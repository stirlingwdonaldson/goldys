package com.goldys.platform.forecasting;

import com.goldys.platform.semantic.BookingPickupPoint;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

final class PickupCurve {
  static final int MAX_LEAD = 60;
  static final long MIN_SETTLED_COVERS = 200;
  private static final BigDecimal FLOOR = new BigDecimal("0.02");

  private PickupCurve() {}

  static List<List<BigDecimal>> from(List<BookingPickupPoint> points) {
    long[][] books = new long[7][MAX_LEAD + 1];
    for (BookingPickupPoint p : points) {
      if (p.leadDays() < 0 || p.leadDays() > MAX_LEAD) continue;
      books[p.tradingDate().getDayOfWeek().getValue() - 1][p.leadDays()] += p.bookedCovers();
    }
    List<List<BigDecimal>> curve = new ArrayList<>(7);
    boolean any = false;
    for (long[] byLead : books) {
      long settled = byLead[0];
      if (settled < MIN_SETTLED_COVERS) {
        curve.add(null);
        continue;
      }
      any = true;
      List<BigDecimal> row = new ArrayList<>(MAX_LEAD + 1);
      for (long book : byLead) {
        BigDecimal share =
            BigDecimal.valueOf(book).divide(BigDecimal.valueOf(settled), 4, RoundingMode.HALF_UP);
        row.add(share.max(FLOOR).min(BigDecimal.ONE));
      }
      curve.add(row);
    }
    return any ? curve : null;
  }
}
