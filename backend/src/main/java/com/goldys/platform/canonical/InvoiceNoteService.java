package com.goldys.platform.canonical;

import java.time.Clock;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InvoiceNoteService {
  private static final Clock CLOCK = Clock.systemUTC();

  private final InvoiceNoteRepository repository;

  private final CanonicalInvoiceQuery invoices;

  public InvoiceNoteService(InvoiceNoteRepository repository, CanonicalInvoiceQuery invoices) {
    this.repository = repository;
    this.invoices = invoices;
  }

  @Transactional
  public void record(String invoiceNumber, String note) {
    if (invoiceNumber == null || note == null || note.isBlank()) {
      return;
    }
    invoices.requireUnambiguousNumber(invoiceNumber);
    InvoiceNote existing = repository.findById(invoiceNumber).orElse(null);
    if (existing != null && existing.note().equals(note)) {
      return;
    }
    repository.save(InvoiceNote.create(invoiceNumber, note, CLOCK.instant()));
  }
}
