package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface PlatformFigureQuery {
  int MAX_DAYS = 92;

  List<PlatformFigureComparison> compare(LocalDate from, LocalDate to);
}
