package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.LabourMetric;
import com.goldys.platform.semantic.LabourMetricsQuery;
import com.goldys.platform.semantic.PendingLabour;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ResolvedLabourQuery implements LabourMetricsQuery {
  private static final String PENDING =
      """
      select trading_date, coalesce(department, 'Unknown team'), count(*), sum(hours),
             count(*) filter (where hours is null)
      from resolved_staff_shift
      where trading_date between ? and ? and status = 'PENDING' and not on_leave
        and (shift_start is not null or shift_end is not null)
      group by 1, 2
      order by 1, 2
      """;

  private final ResolvedLabourDayRepository repository;
  private final JdbcTemplate jdbc;

  public ResolvedLabourQuery(ResolvedLabourDayRepository repository, JdbcTemplate jdbc) {
    this.repository = repository;
    this.jdbc = jdbc;
  }

  @Override
  public List<PendingLabour> pendingLabour(LocalDate from, LocalDate to) {
    return jdbc.query(
        PENDING,
        (rs, i) ->
            new PendingLabour(
                rs.getObject(1, LocalDate.class),
                rs.getString(2),
                rs.getInt(3),
                rs.getBigDecimal(4),
                rs.getInt(5)),
        from,
        to);
  }

  @Override
  public List<LabourMetric> dailyLabour(LocalDate from, LocalDate to) {
    return rows(from, to).stream().map(this::toMetric).toList();
  }

  @Override
  public BigDecimal scheduledHours(LocalDate from, LocalDate to) {
    return sumKnown(rows(from, to).stream().map(ResolvedLabourDay::scheduledHours).toList());
  }

  @Override
  public BigDecimal actualHours(LocalDate from, LocalDate to) {
    return sumKnown(rows(from, to).stream().map(ResolvedLabourDay::actualHours).toList());
  }

  @Override
  public BigDecimal labourCost(LocalDate from, LocalDate to) {
    return sumKnown(rows(from, to).stream().map(ResolvedLabourDay::actualCost).toList());
  }

  @Override
  public BigDecimal scheduledVsActualVariance(LocalDate from, LocalDate to) {
    var scheduled = scheduledHours(from, to);
    var actual = actualHours(from, to);
    return scheduled == null || actual == null ? null : scheduled.subtract(actual);
  }

  private List<ResolvedLabourDay> rows(LocalDate from, LocalDate to) {
    return repository.findByTradingDateBetweenOrderByTradingDateAscDepartmentAsc(from, to);
  }

  private LabourMetric toMetric(ResolvedLabourDay r) {
    return new LabourMetric(
        r.tradingDate(),
        r.department(),
        r.scheduledHours(),
        r.actualHours(),
        r.scheduledCost(),
        r.actualCost(),
        r.authoritativeSource(),
        r.hasConflict(),
        r.incompleteShiftCount(),
        r.incompleteRosterCount());
  }

  private static BigDecimal sumKnown(List<BigDecimal> values) {
    BigDecimal total = null;
    for (BigDecimal v : values) if (v != null) total = total == null ? v : total.add(v);
    return total;
  }
}
