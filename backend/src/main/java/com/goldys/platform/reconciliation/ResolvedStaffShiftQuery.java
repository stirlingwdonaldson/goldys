package com.goldys.platform.reconciliation;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.semantic.StaffShift;
import com.goldys.platform.semantic.StaffShiftBreak;
import com.goldys.platform.semantic.StaffShiftQuery;
import com.goldys.platform.semantic.StaffShiftStatus;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolvedStaffShiftQuery implements StaffShiftQuery {
  private static final ObjectMapper JSON = new ObjectMapper().findAndRegisterModules();
  private static final int MAX_ROWS = 50000;
  private static final String SQL =
      """
      select s.*, r.shift_start rostered_start, r.shift_end rostered_end, r.hours rostered_hours
      from resolved_staff_shift s
      left join resolved_staff_shift r
        on r.source_record_ref = s.roster_ref and r.status = 'ROSTERED'
      where s.trading_date between ? and ?
      order by s.trading_date, s.shift_start nulls last, s.staff_name, s.source_record_ref
      limit ?
      """;

  private final JdbcTemplate jdbc;

  public ResolvedStaffShiftQuery(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  @Transactional(readOnly = true)
  public List<StaffShift> shifts(LocalDate from, LocalDate to) {
    List<StaffShift> shifts =
        jdbc.query(SQL, ResolvedStaffShiftQuery::shift, from, to, MAX_ROWS + 1);
    if (shifts.size() > MAX_ROWS)
      throw new IllegalArgumentException("Too many shifts; choose a shorter period");
    return shifts;
  }

  private static StaffShift shift(ResultSet rs, int row) throws SQLException {
    return new StaffShift(
        rs.getString("source_record_ref"),
        rs.getObject("trading_date", LocalDate.class),
        StaffShiftStatus.valueOf(rs.getString("status")),
        rs.getBoolean("on_leave"),
        rs.getString("staff_ref"),
        rs.getString("staff_name"),
        rs.getString("department"),
        instant(rs, "shift_start"),
        instant(rs, "shift_end"),
        rs.getBigDecimal("hours"),
        rs.getBigDecimal("paid_break_minutes"),
        rs.getBigDecimal("unpaid_break_minutes"),
        breaks(rs.getString("breaks")),
        instant(rs, "rostered_start"),
        instant(rs, "rostered_end"),
        rs.getBigDecimal("rostered_hours"));
  }

  private static Instant instant(ResultSet rs, String column) throws SQLException {
    var value = rs.getTimestamp(column);
    return value == null ? null : value.toInstant();
  }

  private static List<StaffShiftBreak> breaks(String json) {
    try {
      return JSON.readValue(json, new TypeReference<>() {});
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Stored shift breaks are unreadable", e);
    }
  }
}
