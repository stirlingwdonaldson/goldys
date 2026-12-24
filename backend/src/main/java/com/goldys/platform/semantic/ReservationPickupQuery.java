package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface ReservationPickupQuery {

  List<BookingPickupPoint> pickup(LocalDate from, LocalDate to, int maxLeadDays);
}
