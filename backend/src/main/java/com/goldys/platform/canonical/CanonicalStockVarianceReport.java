package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "canonical_stock_variance_report")
class CanonicalStockVarianceReport extends BitemporalEntity {
  @Column(name = "opening_date", nullable = false, updatable = false)
  private LocalDate openingDate;

  @Column(name = "closing_date", nullable = false, updatable = false)
  private LocalDate closingDate;

  @Column(name = "variance_total", nullable = false, updatable = false, precision = 18, scale = 6)
  private BigDecimal varianceTotal;

  @JdbcTypeCode(SqlTypes.CHAR)
  @Column(name = "content_sha256", nullable = false, updatable = false, length = 64)
  private String contentSha256;

  protected CanonicalStockVarianceReport() {}

  CanonicalStockVarianceReport(
      UUID logicalEntityId,
      String sourceRecordRef,
      Instant recordedAt,
      StockVarianceInput input,
      String contentSha256) {
    super(
        logicalEntityId,
        input.sourceSystem(),
        sourceRecordRef,
        input.rawRecordId(),
        recordedAt,
        recordedAt);
    this.openingDate = input.openingDate();
    this.closingDate = input.closingDate();
    this.varianceTotal = input.varianceTotal();
    this.contentSha256 = contentSha256;
  }

  String contentSha256() {
    return contentSha256;
  }
}
