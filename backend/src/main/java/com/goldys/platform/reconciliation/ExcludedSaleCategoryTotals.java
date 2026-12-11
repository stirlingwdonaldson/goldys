package com.goldys.platform.reconciliation;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
class ExcludedSaleCategoryTotals {
  static final Set<String> LIGHTSPEED_SOURCES = Set.of("LIGHTSPEED", "LIGHTSPEED_PAYMENTS");

  private final JdbcTemplate jdbc;

  ExcludedSaleCategoryTotals(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  record Excluded(BigDecimal amount, BigDecimal tax) {}

  Map<LocalDate, Excluded> forDates(Collection<LocalDate> dates) {
    Map<LocalDate, Excluded> out = new HashMap<>();
    if (dates.isEmpty()) {
      return out;
    }
    jdbc.query(
        """
        select trading_date,
          case when count(amount) = count(*) then sum(amount) end as amount,
          sum(coalesce(total_tax, 0)) as tax
        from canonical_sale_item
        where superseded_at is null and upper(btrim(category_name)) = 'CASH OUT'
          and source_system = 'LIGHTSPEED' and trading_date = any(?::date[])
        group by trading_date
        """,
        rs -> {
          out.put(
              rs.getObject("trading_date", LocalDate.class),
              new Excluded(rs.getBigDecimal("amount"), rs.getBigDecimal("tax")));
        },
        (Object) dates.stream().map(LocalDate::toString).toArray(String[]::new));
    return out;
  }

  static SourceTotal exclude(SourceTotal source, Excluded excluded) {
    if (excluded == null || !LIGHTSPEED_SOURCES.contains(source.sourceSystem())) {
      return source;
    }
    if (excluded.amount() == null) {
      return new SourceTotal(source.sourceSystem(), null, null, null, source.recordedAt());
    }
    BigDecimal exTax = excluded.amount().subtract(excluded.tax());
    return new SourceTotal(
        source.sourceSystem(),
        minus(source.totalSales(), excluded.amount()),
        minus(source.gstTotal(), excluded.tax()),
        minus(source.netTotal(), exTax),
        source.recordedAt());
  }

  private static BigDecimal minus(BigDecimal value, BigDecimal excluded) {
    return value == null ? null : value.subtract(excluded);
  }
}
