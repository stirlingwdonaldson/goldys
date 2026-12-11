package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.LightspeedDailySalesCorrection;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class DailySalesCorrectionApplicationService {
  private static final Logger log =
      LoggerFactory.getLogger(DailySalesCorrectionApplicationService.class);
  private static final ResourceKey RESOURCE = new ResourceKey("reconciliation.sales");

  private final PermissionService permissions;
  private final LightspeedDailySalesCorrection correction;

  public DailySalesCorrectionApplicationService(
      PermissionService permissions, LightspeedDailySalesCorrection correction) {
    this.permissions = permissions;
    this.correction = correction;
  }

  public Plan plan(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    return Plan.of(correction.plan(from, to));
  }

  public Plan apply(UserRole role, String actorEmail, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    Plan applied = Plan.of(correction.apply(from, to));
    log.info(
        "Lightspeed daily-sales correction {}..{} by {}: {} retracted, {} derived",
        from,
        to,
        actorEmail,
        applied.retractions().size(),
        applied.derivations().size());
    return applied;
  }

  public record Retraction(UUID factId, LocalDate tradingDate, BigDecimal totalSales) {}

  public record Derivation(
      LocalDate tradingDate, BigDecimal previousTotal, BigDecimal totalSales) {}

  public record Plan(
      LocalDate from,
      LocalDate to,
      List<Retraction> retractions,
      List<Derivation> derivations,
      int unchangedDerivations,
      List<LocalDate> heldDates,
      boolean undatedPaymentIssues,
      List<LocalDate> datesWithoutLightspeed) {
    static Plan of(LightspeedDailySalesCorrection.Plan p) {
      return new Plan(
          p.from(),
          p.to(),
          p.retractions().stream()
              .map(r -> new Retraction(r.factId(), r.tradingDate(), r.totalSales()))
              .toList(),
          p.derivations().stream()
              .map(d -> new Derivation(d.tradingDate(), d.previousTotal(), d.totalSales()))
              .toList(),
          p.unchangedDerivations(),
          p.heldDates(),
          p.undatedPaymentIssues(),
          p.datesWithoutLightspeed());
    }
  }
}
