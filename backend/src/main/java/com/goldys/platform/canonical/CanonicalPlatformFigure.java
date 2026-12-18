package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "canonical_platform_figure")
class CanonicalPlatformFigure extends BitemporalEntity {
  @Column(name = "report", nullable = false, updatable = false, length = 64)
  private String report;

  @Column(name = "metric", nullable = false, updatable = false, length = 64)
  private String metric;

  @Column(name = "scope", nullable = false, updatable = false)
  private String scope;

  @Column(name = "period_kind", nullable = false, updatable = false, length = 16)
  private String periodKind;

  @Column(name = "period_start", nullable = false, updatable = false)
  private LocalDate periodStart;

  @Column(name = "period_end", nullable = false, updatable = false)
  private LocalDate periodEnd;

  @Column(name = "value", nullable = false, updatable = false, precision = 18, scale = 6)
  private BigDecimal value;

  @Column(name = "unit", nullable = false, updatable = false, length = 16)
  private String unit;

  @Column(name = "tax_basis", nullable = false, updatable = false, length = 16)
  private String taxBasis;

  @Column(name = "captured_at", nullable = false, updatable = false)
  private Instant capturedAt;

  protected CanonicalPlatformFigure() {}

  private CanonicalPlatformFigure(
      UUID logicalId, Instant validFrom, Instant recordedAt, PlatformFigureInput input) {
    super(
        logicalId,
        input.sourceSystem(),
        input.sourceRecordRef(),
        input.rawRecordId(),
        validFrom,
        recordedAt);
    this.report = input.report();
    this.metric = input.metric();
    this.scope = input.scope();
    this.periodKind = input.periodKind();
    this.periodStart = input.periodStart();
    this.periodEnd = input.periodEnd();
    this.value = input.value();
    this.unit = input.unit();
    this.taxBasis = input.taxBasis();
    this.capturedAt = input.capturedAt();
  }

  static CanonicalPlatformFigure create(
      UUID logicalId, Instant recordedAt, PlatformFigureInput input) {
    return new CanonicalPlatformFigure(logicalId, recordedAt, recordedAt, input);
  }

  boolean sameFact(PlatformFigureInput input) {
    return value.compareTo(input.value()) == 0
        && Objects.equals(unit, input.unit())
        && Objects.equals(taxBasis, input.taxBasis());
  }

  Instant capturedAt() {
    return capturedAt;
  }
}
