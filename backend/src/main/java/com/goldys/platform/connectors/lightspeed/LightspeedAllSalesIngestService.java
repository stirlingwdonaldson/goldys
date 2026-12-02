package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.DailySalesInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionProcessing;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.ingestion.IngestionStageKind;
import com.goldys.platform.ingestion.IngestionStageOutcome;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Ingests the Lightspeed transaction-level "all sales" webhook: persist the Looker envelope
 * byte-faithfully, then parse the embedded CSV and aggregate per-sale-date rows into canonical
 * daily totals.
 *
 * <p>The per-transaction gross ({@code Sales Data Total Inc Tax}) is already net of refunds and
 * adjustments, so it is summed directly per sale date without re-adding adjustment money.
 */
@Service
public class LightspeedAllSalesIngestService {
  private static final Logger log = LoggerFactory.getLogger(LightspeedAllSalesIngestService.class);

  private final IngestionService ingestion;
  private final IngestionProcessing processing;
  private final CanonicalDailySalesIngest canonical;
  private final LightspeedAllSalesCsvParser parser;

  public LightspeedAllSalesIngestService(
      IngestionService ingestion,
      CanonicalDailySalesIngest canonical,
      LightspeedAllSalesCsvParser parser) {
    this.ingestion = ingestion;
    this.processing = IngestionProcessing.forPush(ingestion);
    this.canonical = canonical;
    this.parser = parser;
  }

  public void ingest(byte[] body) {
    UUID rawId =
        ingestion.ingestPushForProcessing(
            "LIGHTSPEED",
            "lightspeed-all-sales",
            FetchMethod.FILE_EXPORT,
            "application/json",
            body,
            StandardCharsets.UTF_8.name(),
            "lightspeed-all-sales");
    parseAndRecord(body, rawId);
  }

  private void parseAndRecord(byte[] body, UUID rawId) {
    List<LightspeedAllSale> sales =
        processing.parse(rawId, () -> parser.parse(LightspeedEnvelope.csv(body)));

    if (sales.isEmpty()) {
      log.warn("Lightspeed all-sales webhook delivered an empty report (no data rows)");
      ingestion.recordProcessingStage(
          rawId, IngestionStageKind.CANONICALIZED, IngestionStageOutcome.EMPTY);
      return;
    }

    Map<LocalDate, Totals> byDate = new LinkedHashMap<>();
    for (LightspeedAllSale sale : sales) {
      byDate.computeIfAbsent(sale.saleDate(), d -> new Totals()).add(sale);
    }

    processing.canonicalize(
        rawId,
        byDate.entrySet(),
        entry -> {
          Totals t = entry.getValue();
          canonical.record(
              new DailySalesInput(
                  "LIGHTSPEED",
                  entry.getKey(),
                  t.total,
                  t.gst,
                  t.gst == null || t.total == null ? null : t.total.subtract(t.gst),
                  rawId));
        });
  }

  private static final class Totals {
    BigDecimal total = BigDecimal.ZERO;
    BigDecimal gst = BigDecimal.ZERO;

    void add(LightspeedAllSale sale) {
      total = total == null || sale.totalIncTax() == null ? null : total.add(sale.totalIncTax());
      gst = gst == null || sale.totalTax() == null ? null : gst.add(sale.totalTax());
    }
  }
}
