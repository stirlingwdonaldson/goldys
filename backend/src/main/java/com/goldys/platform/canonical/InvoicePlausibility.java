package com.goldys.platform.canonical;

import java.time.LocalDate;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

final class InvoicePlausibility {
  static final LocalDate EARLIEST_INVOICE_DATE = LocalDate.of(2020, 1, 1);
  static final int MAX_DAYS_AHEAD = 60;

  private static final Set<String> PLACEHOLDER_NUMBERS =
      Set.of("unknown", "n/a", "na", "none", "null", "tba", "tbc");

  private InvoicePlausibility() {}

  static Optional<String> holdReason(String invoiceNumber, LocalDate invoiceDate, LocalDate today) {
    if (isPlaceholderNumber(invoiceNumber)) {
      return Optional.of(
          "placeholder invoice number '" + (invoiceNumber == null ? "" : invoiceNumber) + "'");
    }
    if (invoiceDate != null && invoiceDate.isBefore(EARLIEST_INVOICE_DATE)) {
      return Optional.of(
          "invoice date " + invoiceDate + " is before " + EARLIEST_INVOICE_DATE + " (placeholder)");
    }
    if (invoiceDate != null && invoiceDate.isAfter(today.plusDays(MAX_DAYS_AHEAD))) {
      return Optional.of(
          "invoice date " + invoiceDate + " is more than " + MAX_DAYS_AHEAD + " days ahead");
    }
    return Optional.empty();
  }

  static boolean isPlaceholderNumber(String invoiceNumber) {
    if (invoiceNumber == null || invoiceNumber.isBlank()) {
      return true;
    }
    String normalized = invoiceNumber.strip().toLowerCase(Locale.ROOT);
    return PLACEHOLDER_NUMBERS.contains(normalized)
        || normalized.chars().noneMatch(Character::isLetterOrDigit);
  }
}
