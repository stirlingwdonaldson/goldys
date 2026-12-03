package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalProductSalesQuery;
import com.goldys.platform.canonical.SourceProductSaleFactIngest;
import com.goldys.platform.canonical.SourceProductSaleFactInput;
import com.goldys.platform.ingestion.RawLedgerQuery;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.source-product-sale-fact-backfill", havingValue = "true")
public class SourceProductSaleFactBackfillRunner implements ApplicationRunner {
  private static final Logger log =
      LoggerFactory.getLogger(SourceProductSaleFactBackfillRunner.class);
  private static final String SALE_ITEMS_REF_PREFIX = "sale-items:";

  private final RawLedgerQuery rawLedger;
  private final CtbSaleItemParser parser;
  private final SourceProductSaleFactIngest ingest;
  private final CanonicalProductSalesQuery productSales;

  public SourceProductSaleFactBackfillRunner(
      RawLedgerQuery rawLedger,
      CtbSaleItemParser parser,
      SourceProductSaleFactIngest ingest,
      CanonicalProductSalesQuery productSales) {
    this.rawLedger = rawLedger;
    this.parser = parser;
    this.ingest = ingest;
    this.productSales = productSales;
  }

  @Override
  public void run(ApplicationArguments args) {
    Result result = replay();
    log.info(
        "source_product_sale_fact backfill processed={} accepted={} rejected={} ambiguous={} skipped={}",
        result.processed(),
        result.accepted(),
        result.rejected(),
        result.ambiguous(),
        result.skipped());
  }

  public Result replay() {
    int processed = 0;
    int accepted = 0;
    int rejected = 0;
    int ambiguous = 0;
    int skipped = 0;

    for (RawLedgerQuery.RawRecordRef ref :
        rawLedger.rawRecordRefsForFetcher("CTB", "ctb-revenue")) {
      processed++;
      LocalDate day = null;
      if (ref.sourceRecordRef() != null
          && ref.sourceRecordRef().startsWith(SALE_ITEMS_REF_PREFIX)) {
        day = parseDay(ref.sourceRecordRef());
        if (day == null) {
          rejected++;
          continue;
        }
      } else if (ref.sourceRecordRef() != null) {
        skipped++;
        continue;
      }

      byte[] bytes = rawLedger.payloadBytes(ref.id());
      if (bytes == null) {
        skipped++;
        continue;
      }

      if (day == null) {
        if (!parser.isSaleItemEnvelope(bytes)) {
          skipped++;
          continue;
        }
        List<LocalDate> dates = productSales.tradingDatesForRawRecord(ref.id());
        if (dates.size() == 1) {
          day = dates.get(0);
        } else {
          ambiguous++;
          continue;
        }
      }

      List<CtbSaleItem> items;
      try {
        items = CtbEvidenceParsing.parse(ref.id(), () -> parser.parse(bytes));
      } catch (ConnectorFetchException e) {
        log.warn("Skipping unparseable sale-items record {}: {}", ref.id(), e.getMessage());
        rejected++;
        continue;
      }
      if (items.stream().anyMatch(item -> item.uniqueId() != null)) {
        if (!parser.isCompleteReport(bytes)) {
          log.warn("Skipping incomplete sale-item report {}", ref.id());
          rejected++;
          continue;
        }
        try {
          var batch = new CtbProductSalesBatch(day);
          for (var item : items) batch.add(item, ref.id());
          ingest.recordReport(batch.sourceFacts(), ref.id());
          accepted += batch.sourceFacts().size();
        } catch (ConnectorFetchException e) {
          log.warn("Skipping conflicting sale-item report {}: {}", ref.id(), e.getMessage());
          rejected++;
        }
        continue;
      }
      List<SourceProductSaleFactInput> toRecord = new ArrayList<>();
      for (CtbSaleItem item : items) {
        String code = item.stockCode();
        if (code == null || code.isBlank()) {
          rejected++;
          continue;
        }
        accepted++;
        toRecord.add(item.sourceFact(day, ref.id()));
      }
      if (!toRecord.isEmpty()) ingest.recordAll(toRecord);
    }
    return new Result(processed, accepted, rejected, ambiguous, skipped);
  }

  private static LocalDate parseDay(String ref) {
    try {
      return LocalDate.parse(ref.substring(SALE_ITEMS_REF_PREFIX.length()));
    } catch (DateTimeParseException e) {
      return null;
    }
  }

  public record Result(int processed, int accepted, int rejected, int ambiguous, int skipped) {}
}
