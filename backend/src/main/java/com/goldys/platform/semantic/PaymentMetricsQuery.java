package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface PaymentMetricsQuery {

  List<PaymentMix> dailyMix(LocalDate from, LocalDate to);
}
