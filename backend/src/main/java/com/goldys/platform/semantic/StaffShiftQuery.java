package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface StaffShiftQuery {
  List<StaffShift> shifts(LocalDate from, LocalDate to);
}
