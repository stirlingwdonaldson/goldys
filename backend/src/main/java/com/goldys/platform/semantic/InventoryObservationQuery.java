package com.goldys.platform.semantic;

import java.time.LocalDate;
import java.util.List;

public interface InventoryObservationQuery {
  List<InventoryObservation> observations(
      LocalDate from, LocalDate to, String kind, int offset, int limit);
}
