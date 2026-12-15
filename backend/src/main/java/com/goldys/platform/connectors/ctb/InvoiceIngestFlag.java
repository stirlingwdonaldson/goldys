package com.goldys.platform.connectors.ctb;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "invoice_ingest_flag")
class InvoiceIngestFlag {

  @Id private UUID id;

  @Enumerated(EnumType.STRING)
  @Column(name = "flag_type", nullable = false, updatable = false)
  private InvoiceIngestFlagType flagType;

  @Column(name = "invoice_number", updatable = false)
  private String invoiceNumber;

  @Column(name = "pdf_filename", updatable = false)
  private String pdfFilename;

  @Column(name = "stock_code", updatable = false)
  private String stockCode;

  @Column(name = "detail", updatable = false)
  private String detail;

  @Column(name = "occurred_at", nullable = false, updatable = false)
  private Instant occurredAt;

  @Column(name = "resolved_at")
  private Instant resolvedAt;

  @Column(name = "accepted_at")
  private Instant acceptedAt;

  @Column(name = "accepted_by")
  private UUID acceptedBy;

  @Column(name = "acceptance_reason")
  private String acceptanceReason;

  @Column(name = "acceptance_raw_id")
  private UUID acceptanceRawId;

  Instant acceptedAt() {
    return acceptedAt;
  }

  UUID acceptedBy() {
    return acceptedBy;
  }

  String acceptanceReason() {
    return acceptanceReason;
  }

  Instant resolvedAt() {
    return resolvedAt;
  }

  protected InvoiceIngestFlag() {}

  private InvoiceIngestFlag(
      InvoiceIngestFlagType flagType,
      String invoiceNumber,
      String pdfFilename,
      String stockCode,
      String detail,
      Instant occurredAt) {
    this.id = UUID.randomUUID();
    this.flagType = Objects.requireNonNull(flagType, "flagType");
    this.invoiceNumber = invoiceNumber;
    this.pdfFilename = pdfFilename;
    this.stockCode = stockCode;
    this.detail = detail;
    this.occurredAt = Objects.requireNonNull(occurredAt, "occurredAt");
  }

  static InvoiceIngestFlag create(
      InvoiceIngestFlagType flagType,
      String invoiceNumber,
      String pdfFilename,
      String stockCode,
      String detail,
      Instant occurredAt) {
    return new InvoiceIngestFlag(
        flagType, invoiceNumber, pdfFilename, stockCode, detail, occurredAt);
  }

  UUID id() {
    return id;
  }

  InvoiceIngestFlagType flagType() {
    return flagType;
  }

  String invoiceNumber() {
    return invoiceNumber;
  }

  String pdfFilename() {
    return pdfFilename;
  }

  String stockCode() {
    return stockCode;
  }

  String detail() {
    return detail;
  }

  Instant occurredAt() {
    return occurredAt;
  }

  void resolve(Instant at) {
    if (resolvedAt == null) {
      this.resolvedAt = Objects.requireNonNull(at, "resolvedAt");
    }
  }
}
