package com.goldys.platform.semantic;

import java.time.LocalDate;

public record BookingPickupPoint(LocalDate tradingDate, int leadDays, long bookedCovers) {}
