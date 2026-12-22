package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.semantic.LabourSalesDay;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class LabourPercentTest {
  private static final LocalDate MON = LocalDate.of(2026, 12, 14);

  private static LabourSalesDay day(int offset, String wages, String foh, String boh, String net) {
    return new LabourSalesDay(MON.plusDays(offset), big(wages), big(foh), big(boh), big(net));
  }

  private static BigDecimal big(String value) {
    return value == null ? null : new BigDecimal(value);
  }

  @Test
  void labourPercentIsAllWagesOverNetSalesAndDepartmentsAddUpWithAdmin() {
    var result =
        LabourPercent.of(
            MON,
            MON.plusDays(1),
            List.of(day(0, "3000", "1500", "1200", "10000"), day(1, "1000", "500", "400", "5000")),
            List.of());

    assertThat(result.labourPercent()).isEqualByComparingTo("0.2667");
    assertThat(result.fohPercent()).isEqualByComparingTo("0.1333");
    assertThat(result.bohPercent()).isEqualByComparingTo("0.1067");
    assertThat(result.excludedDays()).isEmpty();
  }

  @Test
  void daysWithoutBothWagesAndSalesAreLeftOutOfBothSidesAndListed() {
    var result =
        LabourPercent.of(
            MON,
            MON.plusDays(2),
            List.of(
                day(0, "3000", "1500", "1200", "10000"),
                day(1, null, null, null, "8000"),
                day(2, "900", "400", "500", null)),
            List.of());

    assertThat(result.labourPercent()).isEqualByComparingTo("0.3000");
    assertThat(result.wages()).isEqualByComparingTo("3000");
    assertThat(result.excludedDays()).containsExactly("2026-12-15", "2026-12-16");
  }

  @Test
  void noPairedDayLeavesEveryFigureMissingRatherThanZero() {
    var result = LabourPercent.of(MON, MON, List.of(day(0, null, null, null, "8000")), List.of());

    assertThat(result.labourPercent()).isNull();
    assertThat(result.fohPercent()).isNull();
    assertThat(result.wages()).isNull();
  }
}
