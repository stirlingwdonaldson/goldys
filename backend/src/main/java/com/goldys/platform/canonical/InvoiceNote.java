package com.goldys.platform.canonical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "invoice_note")
class InvoiceNote {

  @Id
  @Column(name = "invoice_number")
  private String invoiceNumber;

  @Column(name = "note", nullable = false)
  private String note;

  @Column(name = "recorded_at", nullable = false)
  private Instant recordedAt;

  protected InvoiceNote() {}

  private InvoiceNote(String invoiceNumber, String note, Instant recordedAt) {
    this.invoiceNumber = Objects.requireNonNull(invoiceNumber, "invoiceNumber");
    this.note = Objects.requireNonNull(note, "note");
    this.recordedAt = Objects.requireNonNull(recordedAt, "recordedAt");
  }

  static InvoiceNote create(String invoiceNumber, String note, Instant recordedAt) {
    return new InvoiceNote(invoiceNumber, note, recordedAt);
  }

  String note() {
    return note;
  }
}
