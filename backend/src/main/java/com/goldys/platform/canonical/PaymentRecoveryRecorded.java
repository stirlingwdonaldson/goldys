package com.goldys.platform.canonical;

import java.time.LocalDate;
import java.util.List;

public record PaymentRecoveryRecorded(List<LocalDate> tradingDates) {
  public PaymentRecoveryRecorded {
    tradingDates = List.copyOf(tradingDates);
  }
}
