package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.StaffShiftsRecorded;
import java.time.LocalDate;
import java.util.Collection;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StaffShiftProjector {
  private static final String PROJECT =
      """
      insert into resolved_staff_shift
        (source_record_ref, trading_date, status, on_leave, staff_ref, staff_name, department,
         shift_start, shift_end, hours, paid_break_minutes, unpaid_break_minutes, breaks,
         roster_ref, resolved_at)
      select source_record_ref, shift_date, status, on_leave, staff_ref, staff_name, department,
             shift_start, shift_end, hours, paid_break_minutes, unpaid_break_minutes, breaks,
             roster_ref, now()
      from canonical_staff_shift
      where superseded_at is null and source_system = 'TANDA' and shift_date >= ?
      """;

  private final JdbcTemplate jdbc;
  private final LocalDate coverageStart;

  public StaffShiftProjector(
      JdbcTemplate jdbc, @Value("${tanda.coverage-start:2026-11-23}") String coverageStart) {
    this.jdbc = jdbc;
    this.coverageStart = LocalDate.parse(coverageStart);
  }

  @Transactional
  public void recomputeAll() {
    jdbc.update("delete from resolved_staff_shift");
    jdbc.update(PROJECT, coverageStart);
  }

  @Transactional
  public void recompute(Collection<LocalDate> dates) {
    if (dates.isEmpty()) return;
    java.sql.Date[] days = dates.stream().map(java.sql.Date::valueOf).toArray(java.sql.Date[]::new);
    jdbc.update(
        "delete from resolved_staff_shift where trading_date = any(?::date[])", (Object) days);
    jdbc.update(PROJECT + " and shift_date = any(?::date[])", coverageStart, days);
  }

  @EventListener
  public void on(StaffShiftsRecorded event) {
    recompute(event.dates());
  }
}
