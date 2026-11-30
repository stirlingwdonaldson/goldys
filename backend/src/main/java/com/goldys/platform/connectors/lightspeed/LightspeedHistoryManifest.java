package com.goldys.platform.connectors.lightspeed;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalSaleItemRepair.Snapshot;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Component;

/** Immutable, reviewed original hashes and separately approved financial version preconditions. */
@Component
public class LightspeedHistoryManifest {
  public static final int MAX_BYTES = 25_000_000;
  private final JsonNode manifest;
  private final LightspeedSaleItemCsvParser parser;

  public LightspeedHistoryManifest(ObjectMapper mapper, LightspeedSaleItemCsvParser parser) {
    this.parser = parser;
    try (var stream = getClass().getResourceAsStream("/lightspeed-history-20261126.json")) {
      manifest = mapper.readTree(stream);
    } catch (IOException e) {
      throw new IllegalStateException("Cannot load reviewed Lightspeed manifest", e);
    }
  }

  Export load(byte[] supplied) {
    if (supplied.length > MAX_BYTES)
      throw new IllegalArgumentException("Export exceeds manifest size");
    byte[] bytes = supplied.clone();
    String hash = LightspeedHistoricalRepair.sha256(bytes);
    JsonNode file = null;
    for (var candidate : manifest.path("files"))
      if (candidate.path("sha256").asText().equals(hash)) file = candidate;
    if (file == null)
      throw new IllegalArgumentException("Export SHA-256 is not in the reviewed history manifest");
    parser.requireReceiptLineGrain(bytes);
    var rows = parser.parse(bytes);
    LocalDate first = LocalDate.parse(file.path("first").asText());
    LocalDate last = LocalDate.parse(file.path("last").asText());
    if (rows.size() != file.path("rows").asInt()
        || rows.stream().map(LightspeedSaleItem::receiptLineId).distinct().count() != rows.size())
      throw new IllegalArgumentException("Manifest row count or identity mismatch");
    for (var row : rows) {
      if (row.saleDate() == null
          || row.saleDate().isBefore(first)
          || row.saleDate().isAfter(last)
          || !Long.valueOf(96181).equals(row.siteNumber())
          || row.quantity() == null
          || row.amount() == null
          || row.totalTax() == null
          || row.adjustment().finalExTax() == null
          || row.amount().compareTo(row.totalTax().add(row.adjustment().finalExTax())) != 0)
        throw new IllegalArgumentException("Manifest date, site or financial contract mismatch");
    }
    return new Export(hash, bytes, rows);
  }

  boolean approvedCorrection(Snapshot current, LightspeedSaleItem row) {
    for (var correction : manifest.path("corrections")) {
      if (!correction.path("source_record_ref").asText().equals(row.receiptLineId())) continue;
      var f = correction.path("fields");
      return current.versionId().toString().equals(correction.path("expected_version_id").asText())
          && current
              .fact()
              .rawRecordId()
              .toString()
              .equals(correction.path("expected_raw_record_id").asText())
          && row.saleDate().toString().equals(correction.path("closed_date").asText())
          && matches(current.fact().quantitySold(), f.path("quantity_sold").path("before"))
          && matches(current.fact().amount(), f.path("amount").path("before"))
          && matches(current.fact().totalTax(), f.path("total_tax").path("before"))
          && matches(row.quantity(), f.path("quantity_sold").path("after"))
          && matches(row.amount(), f.path("amount").path("after"))
          && matches(row.totalTax(), f.path("total_tax").path("after"));
    }
    return false;
  }

  private static boolean matches(BigDecimal value, JsonNode expected) {
    return value != null && value.compareTo(new BigDecimal(expected.asText())) == 0;
  }

  record Export(String sha256, byte[] bytes, List<LightspeedSaleItem> rows) {}
}
