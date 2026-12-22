package com.goldys.platform.canonical;

import com.goldys.platform.semantic.StaffShiftStatus;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StaffShiftIngest {
  private final CanonicalStaffShiftRepository repository;
  private final ApplicationEventPublisher publisher;

  public StaffShiftIngest(
      CanonicalStaffShiftRepository repository, ApplicationEventPublisher publisher) {
    this.repository = repository;
    this.publisher = publisher;
  }

  @Transactional(readOnly = true)
  public boolean hasAny(String source) {
    return repository.existsBySourceSystem(source);
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void replaceWindow(
      String source,
      LocalDate from,
      LocalDate workedTo,
      LocalDate rosterTo,
      List<StaffShiftInput> inputs) {
    Map<String, StaffShiftInput> byRef = new HashMap<>();
    for (StaffShiftInput input : inputs)
      if (!source.equals(input.sourceSystem())
          || !inWindow(input.status(), input.shiftDate(), from, workedTo, rosterTo)
          || byRef.put(input.sourceRecordRef(), input) != null)
        throw new IllegalArgumentException("Invalid staff shift snapshot");
    Instant now = Instant.now();
    Set<LocalDate> dates = new HashSet<>();
    Set<String> unchanged = new HashSet<>();
    List<CanonicalStaffShift> closed = new ArrayList<>();
    for (CanonicalStaffShift existing :
        repository.findCurrentScope(source, from, rosterTo, byRef.keySet())) {
      StaffShiftInput input = byRef.get(existing.sourceRecordRef());
      if (input == null
          && !inWindow(existing.status(), existing.shiftDate(), from, workedTo, rosterTo)) continue;
      if (input != null && existing.sameFact(input)) {
        unchanged.add(existing.sourceRecordRef());
        continue;
      }
      existing.supersede(now);
      closed.add(existing);
      dates.add(existing.shiftDate());
    }
    repository.saveAllAndFlush(closed);
    List<CanonicalStaffShift> added = new ArrayList<>();
    for (StaffShiftInput input : inputs) {
      if (unchanged.contains(input.sourceRecordRef())) continue;
      added.add(new CanonicalStaffShift(logicalId(input.sourceRecordRef()), input, now));
      dates.add(input.shiftDate());
    }
    repository.saveAllAndFlush(added);
    if (!dates.isEmpty()) publisher.publishEvent(new StaffShiftsRecorded(Set.copyOf(dates)));
  }

  private static boolean inWindow(
      StaffShiftStatus status,
      LocalDate date,
      LocalDate from,
      LocalDate workedTo,
      LocalDate rosterTo) {
    return !date.isBefore(from)
        && !date.isAfter(status == StaffShiftStatus.ROSTERED ? rosterTo : workedTo);
  }

  private static UUID logicalId(String ref) {
    return UUID.nameUUIDFromBytes(("staff-shift:" + ref).getBytes(StandardCharsets.UTF_8));
  }
}
