package com.goldys.platform.semantic;

import java.time.Instant;

public record InvoiceIngestFlagView(
    String flagType,
    String invoiceNumber,
    String pdfFilename,
    String stockCode,
    String detail,
    Instant occurredAt) {}
