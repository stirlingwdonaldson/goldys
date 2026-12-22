package com.goldys.platform.canonical;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class CanonicalLabourQuery {
  private final CanonicalLabourEntryRepository repository;

  public CanonicalLabourQuery(CanonicalLabourEntryRepository repository) {
    this.repository = repository;
  }

  public List<LabourView> currentLabourForDates(Collection<LocalDate> dates) {
    if (dates.isEmpty()) return List.of();
    var current =
        repository.findCurrentForDates(
            dates, org.springframework.data.domain.PageRequest.of(0, 50001));
    if (current.size() > 50000)
      throw new IllegalStateException("Labour projection exceeds 50000 current facts");
    return current.stream().map(CanonicalLabourQuery::toView).toList();
  }

  public List<LocalDate> currentDatesAfter(LocalDate after) {
    var page = org.springframework.data.domain.PageRequest.of(0, 256);
    return after == null
        ? repository.findCurrentDates(page)
        : repository.findCurrentDatesAfter(after, page);
  }

  private static LabourView toView(CanonicalLabourEntry e) {
    return new LabourView(
        e.sourceSystem(),
        e.department(),
        e.labourDate(),
        e.scheduledHours(),
        e.actualHours(),
        e.scheduledCost(),
        e.actualCost(),
        e.measure(),
        e.awaitingApproval());
  }
}
