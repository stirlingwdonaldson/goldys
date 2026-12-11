package com.goldys.platform.ingestion;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "ingestion_failure")
class IngestionFailure {
  @Id private UUID id;

  @Column(name = "ingestion_run_id", nullable = false, updatable = false)
  private UUID ingestionRunId;

  @Column(name = "source_system", nullable = false, updatable = false)
  private String sourceSystem;

  @Column(name = "failure_type", nullable = false, updatable = false)
  private String failureType;

  @Column(name = "detail", updatable = false)
  private String detail;

  @Column(name = "stack_trace", updatable = false)
  private String stackTrace;

  @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
  @Column(name = "failure_scopes", columnDefinition = "jsonb", updatable = false)
  private java.util.List<com.goldys.platform.ingestion.port.ConnectorFailureScope> failureScopes =
      java.util.List.of();

  IngestionFailure withScopes(
      java.util.List<com.goldys.platform.ingestion.port.ConnectorFailureScope> scopes) {
    this.failureScopes = java.util.List.copyOf(scopes);
    return this;
  }

  java.util.List<com.goldys.platform.ingestion.port.ConnectorFailureScope> failureScopes() {
    return failureScopes == null ? java.util.List.of() : failureScopes;
  }

  @Column(name = "occurred_at", nullable = false, updatable = false)
  private Instant occurredAt;

  @Column(name = "note", nullable = false, updatable = false)
  private boolean note;

  private static final java.util.Set<String> NOTE_TYPES =
      java.util.Set.of(
          "SALE_ITEM_METADATA_UNOBSERVED",
          "RECEIPT_EVIDENCE_UNVERIFIED",
          "INVOICE_IDENTITY_WITHHELD",
          "INVOICE_REVISION_WITHHELD",
          "INVENTORY_PARENT_CAPTURE_HELD",
          "PAYMENT_ROWS_QUARANTINED",
          "PAYMENT_REVISION_HELD",
          "DAILY_SALES_EMPTY_UNVERIFIED",
          "PDF_ENRICHMENT_INCOMPLETE",
          "SFTP_DELIVERY_HELD");

  static boolean isNoteType(String failureType) {
    return NOTE_TYPES.contains(failureType);
  }

  IngestionFailure asNote() {
    this.note = true;
    return this;
  }

  boolean note() {
    return note;
  }

  protected IngestionFailure() {}

  private IngestionFailure(
      UUID ingestionRunId,
      String sourceSystem,
      String failureType,
      String detail,
      String stackTrace,
      Instant occurredAt) {
    this.id = UUID.randomUUID();
    this.ingestionRunId = Objects.requireNonNull(ingestionRunId, "ingestionRunId");
    this.sourceSystem = Objects.requireNonNull(sourceSystem, "sourceSystem");
    this.failureType = requireFailureType(failureType);
    this.detail = detail;
    this.stackTrace = stackTrace;
    this.occurredAt = Objects.requireNonNull(occurredAt, "occurredAt");
  }

  static IngestionFailure record(
      UUID ingestionRunId,
      String sourceSystem,
      String failureType,
      String detail,
      String stackTrace,
      Instant occurredAt) {
    return new IngestionFailure(
        ingestionRunId, sourceSystem, failureType, detail, stackTrace, occurredAt);
  }

  private static String requireFailureType(String failureType) {
    Objects.requireNonNull(failureType, "failureType");
    if (failureType.isBlank()) {
      throw new IllegalArgumentException("failureType must not be blank");
    }
    return failureType;
  }

  UUID id() {
    return id;
  }

  UUID ingestionRunId() {
    return ingestionRunId;
  }

  String sourceSystem() {
    return sourceSystem;
  }

  String failureType() {
    return failureType;
  }

  String detail() {
    return detail;
  }

  String stackTrace() {
    return stackTrace;
  }

  Instant occurredAt() {
    return occurredAt;
  }
}
