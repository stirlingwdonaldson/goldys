package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.LabourPercentQuery;
import com.goldys.platform.semantic.LabourSalesDay;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolvedLabourPercentQuery implements LabourPercentQuery {
  private static final String SQL =
      """
      select d.day::date, l.wages, l.foh, l.boh, s.net_sales, coalesce(l.unapproved, 0)
      from generate_series(?::date, ?::date, interval '1 day') d(day)
      left join (
        select trading_date,
               sum(actual_cost) wages,
               sum(actual_cost) filter (where department = any(?::text[])) foh,
               sum(actual_cost) filter (where department = any(?::text[])) boh,
               sum(unapproved_shift_count) unapproved
        from resolved_labour_day
        where trading_date between ? and ?
        group by trading_date
      ) l on l.trading_date = d.day
      left join resolved_daily_sales s on s.trading_date = d.day
      order by 1
      """;

  private final JdbcTemplate jdbc;

  public ResolvedLabourPercentQuery(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  @Transactional(readOnly = true)
  public List<LabourSalesDay> days(LocalDate from, LocalDate to) {
    return jdbc.query(
        SQL,
        (rs, i) ->
            new LabourSalesDay(
                rs.getObject(1, LocalDate.class),
                rs.getBigDecimal(2),
                rs.getBigDecimal(3),
                rs.getBigDecimal(4),
                rs.getBigDecimal(5),
                rs.getInt(6)),
        from,
        to,
        FOH_TEAMS.toArray(String[]::new),
        BOH_TEAMS.toArray(String[]::new),
        from,
        to);
  }
}
