package com.goldys.platform.canonical;

import com.goldys.platform.canonical.StockVarianceInput.Line;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CanonicalStockVarianceIngest {
  private static final Clock CLOCK = Clock.systemUTC();
  private static final int STORED_SCALE = 6;

  private final CanonicalStockVarianceReportRepository repository;
  private final InventoryObservationReceiptRepository receipts;
  private final JdbcTemplate jdbc;

  CanonicalStockVarianceIngest(
      CanonicalStockVarianceReportRepository repository,
      InventoryObservationReceiptRepository receipts,
      JdbcTemplate jdbc) {
    this.repository = repository;
    this.receipts = receipts;
    this.jdbc = jdbc;
  }

  @Transactional
  public void record(StockVarianceInput input) {
    String ref = "stock-variance:" + input.openingDate() + ":" + input.closingDate();
    var current = repository.lockCurrentSourceFact(input.sourceSystem(), ref);
    if (!receipts.accept("VARIANCE", input.sourceSystem(), ref, input.rawRecordId(), null)) return;
    List<Line> lines =
        input.lines().stream()
            .map(CanonicalStockVarianceIngest::stored)
            .sorted(Comparator.comparingInt(Line::stockSupplierId))
            .toList();
    String content = sha256(lines.toString());
    Instant now = CLOCK.instant();
    if (current.isPresent()) {
      if (current.get().contentSha256().equals(content)) return;
      current.get().supersede(now);
      repository.saveAndFlush(current.get());
    }
    UUID logicalId = UUID.nameUUIDFromBytes(ref.getBytes(StandardCharsets.UTF_8));
    UUID report =
        repository
            .saveAndFlush(new CanonicalStockVarianceReport(logicalId, ref, now, input, content))
            .id();
    jdbc.batchUpdate(
        "insert into canonical_stock_variance_line(report_id,stock_supplier_id,stock_code,description,category,unit,unit_cost,opening_count,purchased,sold,expected_count,closing_count,variance,variance_amount) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        lines.stream()
            .map(
                line ->
                    new Object[] {
                      report,
                      line.stockSupplierId(),
                      line.stockCode(),
                      line.description(),
                      line.category(),
                      line.unit(),
                      line.unitCost(),
                      line.openingCount(),
                      line.purchased(),
                      line.sold(),
                      line.expectedCount(),
                      line.closingCount(),
                      line.variance(),
                      line.varianceAmount()
                    })
            .toList());
  }

  private static Line stored(Line line) {
    return new Line(
        line.stockSupplierId(),
        line.stockCode(),
        line.description(),
        line.category(),
        line.unit(),
        stored(line.unitCost()),
        stored(line.openingCount()),
        stored(line.purchased()),
        stored(line.sold()),
        stored(line.expectedCount()),
        stored(line.closingCount()),
        stored(line.variance()),
        stored(line.varianceAmount()));
  }

  private static BigDecimal stored(BigDecimal value) {
    return value.setScale(STORED_SCALE, RoundingMode.HALF_UP);
  }

  private static String sha256(String content) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256")
                  .digest(content.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException failure) {
      throw new IllegalStateException(failure);
    }
  }
}
