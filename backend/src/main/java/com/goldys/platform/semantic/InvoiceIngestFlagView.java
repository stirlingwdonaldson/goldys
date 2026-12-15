package com.goldys.platform.semantic;

import java.time.Instant;

public record InvoiceIngestFlagView(
    String flagType,
    String invoiceNumber,
    String pdfFilename,
    String stockCode,
    String detail,
    Instant occurredAt,
    java.util.UUID id,
    Instant acceptedAt,
    java.util.UUID acceptedBy,
    String acceptanceReason) {
  public InvoiceIngestFlagView(
      String flagType,
      String invoiceNumber,
      String pdfFilename,
      String stockCode,
      String detail,
      Instant occurredAt) {
    this(
        flagType,
        invoiceNumber,
        pdfFilename,
        stockCode,
        detail,
        occurredAt,
        null,
        null,
        null,
        null);
  }
}
