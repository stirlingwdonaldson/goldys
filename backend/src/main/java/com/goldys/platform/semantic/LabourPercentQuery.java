package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

public interface LabourPercentQuery {
  Set<String> FOH_TEAMS = Set.of("1. FOH Managers", "2. Bar", "3. Floor", "4. Bussy");
  Set<String> BOH_TEAMS = Set.of("5. Kitchen Managers", "6. Kitchen", "7. KP");

  List<LabourSalesDay> days(LocalDate from, LocalDate to);
}
