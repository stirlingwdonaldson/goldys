package com.goldys.platform.reconciliation;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalDailySalesQuery;
import com.goldys.platform.canonical.DailySalesWriteLock;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DailySalesOverrideService {
  private static final ResourceKey RESOURCE = new ResourceKey("reconciliation.sales");
  private static final Clock CLOCK = Clock.systemUTC();

  private final DailySalesOverrideRepository repository;
  private final PermissionService permissions;
  private final CanonicalDailySalesQuery dailySales;
  private final DailySalesProjector projector;
  private final DailySalesWriteLock writeLock;

  public DailySalesOverrideService(
      DailySalesOverrideRepository repository,
      PermissionService permissions,
      CanonicalDailySalesQuery dailySales,
      DailySalesProjector projector,
      DailySalesWriteLock writeLock) {
    this.repository = repository;
    this.permissions = permissions;
    this.dailySales = dailySales;
    this.projector = projector;
    this.writeLock = writeLock;
  }

  @Transactional
  public DailySalesOverride save(
      UserRole actor, String actorEmail, LocalDate date, String source, String reason) {
    permissions.require(actor, RESOURCE, PermissionAction.WRITE);

    writeLock.acquire();
    boolean sourceKnown =
        dailySales.currentDailySalesForDate(date).stream()
            .anyMatch(s -> s.sourceSystem().equals(source));
    if (!sourceKnown) {
      throw new IllegalArgumentException("No data from source '" + source + "' on " + date);
    }

    Instant now = CLOCK.instant();
    Optional<DailySalesOverride> current = repository.lockCurrent(date);
    if (current.isPresent()) {
      current.get().supersede(now);
      repository.saveAndFlush(current.get());
    }
    DailySalesOverride saved =
        repository.save(DailySalesOverride.create(date, source, reason, actorEmail, now));
    projector.recompute(date);
    return saved;
  }

  public Optional<String> currentAuthoritativeSource(LocalDate date) {
    return repository.findCurrent(date).map(DailySalesOverride::authoritativeSource);
  }

  public Optional<OverrideDetail> latestFor(LocalDate date) {
    return repository
        .findCurrent(date)
        .map(
            o ->
                new OverrideDetail(
                    o.authoritativeSource(), o.reason(), o.actorEmail(), o.recordedAt()));
  }

  public record OverrideDetail(
      String authoritativeSource, String reason, String actorEmail, Instant recordedAt) {}
}
