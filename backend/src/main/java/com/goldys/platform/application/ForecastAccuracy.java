package com.goldys.platform.application;

import com.goldys.platform.application.ForecastAccuracyDto.Band;
import com.goldys.platform.application.ForecastAccuracyDto.Score;
import com.goldys.platform.forecasting.ForecastDay;
import com.goldys.platform.forecasting.ForecastOutcome;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.function.Function;

final class ForecastAccuracy {
  private static final int[][] BANDS = {{1, 7}, {8, 14}};
  private static final BigDecimal ONE_THOUSAND = new BigDecimal("1000");
  private static final BigDecimal TWO_THOUSAND = new BigDecimal("2000");

  private ForecastAccuracy() {}

  private record Scored(long lead, LocalDate date, BigDecimal live, BigDecimal trial) {}

  static ForecastAccuracyDto of(List<ForecastOutcome> runs, Map<LocalDate, BigDecimal> actuals) {
    List<Scored> scored = new ArrayList<>();
    for (ForecastOutcome run : runs)
      for (ForecastDay day : run.series()) {
        BigDecimal actual = actuals.get(day.date());
        BigDecimal live = day.quantiles().get("0.5");
        if (actual == null || live == null || day.trial() == null || day.trial().median() == null)
          continue;
        scored.add(
            new Scored(
                ChronoUnit.DAYS.between(run.historyTo(), day.date()),
                day.date(),
                live.subtract(actual).abs(),
                day.trial().median().subtract(actual).abs()));
      }
    TreeSet<LocalDate> dates = new TreeSet<>();
    List<Band> bands = new ArrayList<>();
    for (int[] band : BANDS) {
      List<Scored> in =
          scored.stream().filter(s -> s.lead() >= band[0] && s.lead() <= band[1]).toList();
      in.forEach(s -> dates.add(s.date()));
      bands.add(
          new Band(band[0], band[1], in.size(), score(in, Scored::live), score(in, Scored::trial)));
    }
    return new ForecastAccuracyDto(
        dates.isEmpty() ? null : dates.first(), dates.isEmpty() ? null : dates.last(), bands);
  }

  private static Score score(List<Scored> scored, Function<Scored, BigDecimal> miss) {
    if (scored.isEmpty()) return null;
    List<BigDecimal> misses = scored.stream().map(miss).toList();
    BigDecimal total = misses.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    return new Score(
        total.divide(BigDecimal.valueOf(misses.size()), 2, RoundingMode.HALF_UP),
        within(misses, ONE_THOUSAND),
        within(misses, TWO_THOUSAND));
  }

  private static int within(List<BigDecimal> misses, BigDecimal limit) {
    return (int) misses.stream().filter(m -> m.compareTo(limit) <= 0).count();
  }
}
