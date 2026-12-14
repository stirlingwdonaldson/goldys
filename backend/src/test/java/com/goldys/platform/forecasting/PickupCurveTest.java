package com.goldys.platform.forecasting;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.semantic.BookingPickupPoint;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class PickupCurveTest {
  private static final LocalDate MON = LocalDate.of(2026, 9, 7);
  private static final LocalDate SAT = LocalDate.of(2026, 9, 12);

  @Test
  void poolsBooksPerWeekdayAsShareOfFinalBook() {
    List<BookingPickupPoint> points = new ArrayList<>();
    addDay(points, SAT, 300, 240);
    addDay(points, SAT.minusWeeks(1), 100, 40);

    List<List<BigDecimal>> curve = PickupCurve.from(points);

    List<BigDecimal> saturday = curve.get(5);
    assertThat(saturday.get(0)).isEqualByComparingTo("1");
    assertThat(saturday.get(7)).isEqualByComparingTo("0.7");
    assertThat(saturday.get(60)).isEqualByComparingTo("0.02");
    assertThat(curve.get(0)).as("Monday has no history").isNull();
  }

  @Test
  void returnsNullWhenNoWeekdayHasEnoughHistory() {
    List<BookingPickupPoint> points = new ArrayList<>();
    addDay(points, MON, 50, 10);
    assertThat(PickupCurve.from(points)).isNull();
    assertThat(PickupCurve.from(List.of())).isNull();
  }

  private static void addDay(List<BookingPickupPoint> points, LocalDate date, long fin, long week) {
    for (int lead = 0; lead <= PickupCurve.MAX_LEAD; lead++) {
      long book = lead == 0 ? fin : lead <= 7 ? week : 0;
      points.add(new BookingPickupPoint(date, lead, book));
    }
  }
}
