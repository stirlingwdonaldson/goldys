package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.BookingPickupPoint;
import com.goldys.platform.semantic.ReservationPickupQuery;
import java.sql.Date;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolvedReservationPickupStore implements ReservationPickupQuery {
  private static final int MAX_DAYS = 1500;

  private final JdbcTemplate jdbc;

  public ResolvedReservationPickupStore(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  void deleteAll() {
    jdbc.update("DELETE FROM resolved_reservation_pickup");
  }

  void deleteDates(Collection<LocalDate> dates) {
    List<Object[]> args = new ArrayList<>();
    for (LocalDate date : dates) args.add(new Object[] {Date.valueOf(date)});
    jdbc.batchUpdate("DELETE FROM resolved_reservation_pickup WHERE trading_date = ?", args);
  }

  void insert(Map<LocalDate, long[]> booksByDate) {
    List<Object[]> args = new ArrayList<>();
    booksByDate.forEach(
        (date, book) -> {
          for (int lead = 0; lead < book.length; lead++) {
            args.add(new Object[] {Date.valueOf(date), lead, book[lead]});
          }
        });
    jdbc.batchUpdate(
        "INSERT INTO resolved_reservation_pickup (trading_date, lead_days, booked_covers)"
            + " VALUES (?, ?, ?)",
        args);
  }

  @Override
  @Transactional(readOnly = true)
  public List<BookingPickupPoint> pickup(LocalDate from, LocalDate to, int maxLeadDays) {
    if (from.isAfter(to) || from.plusDays(MAX_DAYS).isBefore(to)) {
      throw new IllegalArgumentException("pickup range must be 0.." + MAX_DAYS + " days");
    }
    return jdbc.query(
        "SELECT trading_date, lead_days, booked_covers FROM resolved_reservation_pickup"
            + " WHERE trading_date BETWEEN ? AND ? AND lead_days <= ?"
            + " ORDER BY trading_date, lead_days",
        (rs, i) -> new BookingPickupPoint(rs.getDate(1).toLocalDate(), rs.getInt(2), rs.getLong(3)),
        Date.valueOf(from),
        Date.valueOf(to),
        maxLeadDays);
  }
}
