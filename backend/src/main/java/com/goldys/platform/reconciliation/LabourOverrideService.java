package com.goldys.platform.reconciliation;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalLabourQuery;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LabourOverrideService {
  private static final ResourceKey RESOURCE = new ResourceKey("labour.hours");
  private static final Clock CLOCK = Clock.systemUTC();

  private final LabourOverrideRepository repository;
  private final PermissionService permissions;
  private final LabourProjector projector;
  private final CanonicalLabourQuery canonical;

  public LabourOverrideService(
      LabourOverrideRepository repository,
      PermissionService permissions,
      LabourProjector projector,
      CanonicalLabourQuery canonical) {
    this.repository = repository;
    this.permissions = permissions;
    this.projector = projector;
    this.canonical = canonical;
  }

  @Transactional
  public LabourOverride save(
      UserRole actor,
      String actorEmail,
      LocalDate date,
      String department,
      BigDecimal overriddenActualHours,
      String reason) {
    permissions.require(actor, RESOURCE, PermissionAction.WRITE);

    if (canonical.currentLabourForDates(Set.of(date)).stream()
        .noneMatch(row -> java.util.Objects.equals(department, row.department()))) {
      throw new IllegalArgumentException(
          "Override requires source evidence for the selected date and department.");
    }

    Instant now = CLOCK.instant();
    Optional<LabourOverride> current = repository.lockCurrent(date, department);
    if (current.isPresent()) {
      current.get().supersede(now);
      repository.saveAndFlush(current.get());
    }
    LabourOverride saved =
        repository.save(
            LabourOverride.create(
                date, department, overriddenActualHours, reason, actorEmail, now));
    projector.recompute(date);
    return saved;
  }

  public Optional<BigDecimal> currentActualHours(LocalDate date, String department) {
    return repository.findCurrent(date, department).map(LabourOverride::overriddenActualHours);
  }
}
