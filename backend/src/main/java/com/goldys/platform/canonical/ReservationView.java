package com.goldys.platform.canonical;

import java.time.Instant;
import java.time.LocalDate;

public record ReservationView(
    LocalDate tradingDate,
    String sourceSystem,
    Instant reservationAt,
    int partySize,
    String status) {}
