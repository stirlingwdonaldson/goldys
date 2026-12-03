package com.goldys.platform.reconciliation;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Service;

@Service
public class OverrideUsageService {
  private static final Clock CLOCK = Clock.systemUTC();
  private static final Duration WINDOW = Duration.ofDays(7);

  private final DailySalesOverrideRepository dailyOverrides;
  private final ProductSalesOverrideRepository productOverrides;

  public OverrideUsageService(
      DailySalesOverrideRepository dailyOverrides,
      ProductSalesOverrideRepository productOverrides) {
    this.dailyOverrides = dailyOverrides;
    this.productOverrides = productOverrides;
  }

  public OverrideUsage usage() {
    Instant since = CLOCK.instant().minus(WINDOW);
    int count =
        (int)
            (dailyOverrides.countByRecordedAtAfter(since)
                + productOverrides.countByRecordedAtAfter(since));
    return new OverrideUsage(count, "last 7 days");
  }
}
