package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.GlCodeIngest;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.util.Comparator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Records GL codes from every stored invoice CSV, oldest first, so the latest export wins. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.ctb-gl-code-backfill", havingValue = "true")
public class CtbGlCodeBackfillRunner implements ApplicationRunner {
  private static final Logger log = LoggerFactory.getLogger(CtbGlCodeBackfillRunner.class);

  private final RawLedgerQuery rawLedger;
  private final CtInvoiceCsvParser parser;
  private final GlCodeIngest glCodes;

  public CtbGlCodeBackfillRunner(
      RawLedgerQuery rawLedger, CtInvoiceCsvParser parser, GlCodeIngest glCodes) {
    this.rawLedger = rawLedger;
    this.parser = parser;
    this.glCodes = glCodes;
  }

  @Override
  public void run(ApplicationArguments args) {
    Result result = replay();
    log.info(
        "ctb gl code backfill files={} unparseable={} codes={}",
        result.files(),
        result.unparseable(),
        result.codes());
  }

  public Result replay() {
    CtbGlCodes codes = new CtbGlCodes();
    int files = 0, unparseable = 0;
    var refs =
        rawLedger.rawRecordRefsForFetcher("CTB", "ctb-invoices").stream()
            .sorted(Comparator.comparing(RawLedgerQuery.RawRecordRef::fetchedAt))
            .toList();
    for (var ref : refs) {
      byte[] bytes = rawLedger.payloadBytes(ref.id());
      if (bytes == null) continue;
      files++;
      try {
        for (CtInvoice invoice : parser.parse(bytes).invoices()) codes.add(invoice, ref.id());
      } catch (ConnectorFetchException e) {
        log.warn("Skipping unparseable invoice CSV {}: {}", ref.id(), e.getMessage());
        unparseable++;
      }
    }
    glCodes.recordAll(codes.inputs());
    return new Result(files, unparseable, codes.inputs().size());
  }

  public record Result(int files, int unparseable, int codes) {}
}
