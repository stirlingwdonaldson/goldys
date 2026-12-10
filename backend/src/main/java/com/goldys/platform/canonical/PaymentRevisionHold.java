package com.goldys.platform.canonical;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

public record PaymentRevisionHold(LocalDate tradingDate, List<String> changedFields) {
  private static final Set<String> FINANCIAL_FIELDS =
      Set.of("amount", "tip", "tendered", "surcharge", "payment_count", "tip_count", "reconciled");

  public PaymentRevisionHold {
    changedFields = List.copyOf(changedFields);
  }

  public boolean financial() {
    return changedFields.stream().anyMatch(FINANCIAL_FIELDS::contains);
  }

  public static String summary(List<PaymentRevisionHold> holds) {
    long financial = holds.stream().filter(PaymentRevisionHold::financial).count();
    var fields = new TreeSet<String>();
    holds.forEach(hold -> fields.addAll(hold.changedFields()));
    return holds.size()
        + " changed payment rows held ("
        + financial
        + " financial, "
        + (holds.size() - financial)
        + " metadata-only; fields: "
        + String.join(", ", fields)
        + ")";
  }
}
