package com.goldys.platform.reconciliation;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.DailySalesWriteLock;
import com.goldys.platform.canonical.ProductSalesWriteLock;
import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResolutionRuleService {
  private static final ResourceKey RESOURCE = new ResourceKey("reconciliation.sales");
  private static final Clock CLOCK = Clock.systemUTC();

  private static final Set<String> ENTITY_TYPES = Set.of("daily_sales", "product_sales");
  private static final Set<String> STRATEGIES = Set.of("priority", "manual", "custom");
  private static final Map<String, List<String>> DEFAULT_ORDER =
      Map.of(
          "daily_sales", List.of("LIGHTSPEED", "LIGHTSPEED_PAYMENTS", "CTB"),
          "product_sales", List.of("LIGHTSPEED", "CTB"));
  private static final Set<String> CUSTOM_LOGIC = Set.of("flag", "highest", "lowest", "newest");

  private final ResolutionRuleRepository repository;
  private final PermissionService permissions;
  private final DailySalesProjector projector;
  private final ProductSalesProjector productProjector;
  private final DailySalesWriteLock writeLock;
  private final ProductSalesWriteLock productWriteLock;

  public ResolutionRuleService(
      ResolutionRuleRepository repository,
      PermissionService permissions,
      DailySalesProjector projector,
      ProductSalesProjector productProjector,
      DailySalesWriteLock writeLock,
      ProductSalesWriteLock productWriteLock) {
    this.repository = repository;
    this.permissions = permissions;
    this.projector = projector;
    this.productProjector = productProjector;
    this.writeLock = writeLock;
    this.productWriteLock = productWriteLock;
  }

  public List<ResolutionRuleView> list() {
    return repository.findAllBySupersededAtIsNullOrderByRecordedAtDesc().stream()
        .map(this::toView)
        .toList();
  }

  @Transactional
  public ResolutionRuleView save(UserRole actor, String actorEmail, RuleInput input) {
    permissions.require(actor, RESOURCE, PermissionAction.WRITE);
    validate(input);
    acquireWriteLock(input.entityType());
    Instant now = CLOCK.instant();
    Optional<ResolutionRule> current = repository.lockCurrent(input.entityType(), input.fieldKey());
    if (current.isPresent()) {
      current.get().supersede(now, actorEmail);
      repository.saveAndFlush(current.get());
    }
    ResolutionRule next =
        ResolutionRule.create(
            input.entityType(),
            input.fieldKey(),
            input.strategy(),
            input.customLogic(),
            input.sourcePriority(),
            actorEmail,
            now,
            input.agreementTolerance() != null
                ? input.agreementTolerance()
                : current.map(ResolutionRule::agreementTolerance).orElse(null),
            current.map(ResolutionRule::agreementTolerancePercent).orElse(null));
    boolean flagDifferences =
        input.flagDifferences() != null
            ? input.flagDifferences()
            : current.map(ResolutionRule::flagDifferences).orElse(true);
    if (!flagDifferences && "priority".equals(input.strategy())) {
      next.withoutFlaggingDifferences();
    }
    ResolutionRule saved = repository.save(next);
    if ("daily_sales".equals(input.entityType())) {
      projector.recomputeAll();
    }
    if ("product_sales".equals(input.entityType())) {
      productProjector.recomputeAll();
    }
    return toView(saved);
  }

  @Transactional
  public ResolutionRuleView useSourceEverywhere(
      UserRole actor, String actorEmail, String entityType, String source) {
    permissions.require(actor, RESOURCE, PermissionAction.WRITE);
    if (!DEFAULT_ORDER.containsKey(entityType)) {
      throw new IllegalArgumentException("Unknown entity type: " + entityType);
    }
    acquireWriteLock(entityType);
    String fieldKey = "daily_sales".equals(entityType) ? "daily_sales" : "*";
    Set<String> order = new LinkedHashSet<>();
    order.add(source);
    repository
        .findCurrent(entityType, fieldKey)
        .map(ResolutionRule::sourcePriority)
        .ifPresent(order::addAll);
    order.addAll(DEFAULT_ORDER.get(entityType));
    return save(
        actor,
        actorEmail,
        new RuleInput(entityType, fieldKey, "priority", null, List.copyOf(order), null, false));
  }

  @Transactional
  public void delete(UserRole actor, String actorEmail, String id) {
    permissions.require(actor, RESOURCE, PermissionAction.WRITE);
    UUID ruleId;
    try {
      ruleId = UUID.fromString(id);
    } catch (IllegalArgumentException e) {
      throw new IllegalArgumentException("Invalid rule id: " + id);
    }
    String entityType =
        repository
            .findCurrentEntityTypeById(ruleId)
            .orElseThrow(() -> new IllegalArgumentException("No current rule with id " + id));
    acquireWriteLock(entityType);
    ResolutionRule current =
        repository
            .findCurrentById(ruleId)
            .orElseThrow(() -> new IllegalArgumentException("No current rule with id " + id));
    current.supersede(CLOCK.instant(), actorEmail);
    if ("daily_sales".equals(current.entityType())) {
      projector.recomputeAll();
    }
    if ("product_sales".equals(current.entityType())) {
      productProjector.recomputeAll();
    }
  }

  public Optional<ResolutionRule> findCurrent(String entityType, String fieldKey) {
    return repository.findCurrent(entityType, fieldKey);
  }

  private void acquireWriteLock(String entityType) {
    if ("product_sales".equals(entityType)) {
      productWriteLock.acquire();
    } else {
      writeLock.acquire();
    }
  }

  public Optional<ResolutionRuleView> currentView(String entityType, String fieldKey) {
    return repository.findCurrent(entityType, fieldKey).map(this::toView);
  }

  public Optional<Instant> lastChangedAt() {
    return repository.findFirstByOrderByRecordedAtDesc().map(ResolutionRule::recordedAt);
  }

  private static void validate(RuleInput input) {
    if (input.entityType() == null || !ENTITY_TYPES.contains(input.entityType())) {
      throw new IllegalArgumentException("Unknown entity type: " + input.entityType());
    }
    if (input.fieldKey() == null || input.fieldKey().isBlank()) {
      throw new IllegalArgumentException("Field key is required.");
    }
    if ("daily_sales".equals(input.entityType()) && !"daily_sales".equals(input.fieldKey())) {
      throw new IllegalArgumentException(
          "Daily-sales rules support only the daily_sales field key.");
    }
    if (input.agreementTolerance() != null
        && (!"daily_sales".equals(input.entityType())
            || input.agreementTolerance().signum() < 0
            || input.agreementTolerance().scale() > 4
            || input.agreementTolerance().precision() - input.agreementTolerance().scale() > 10)) {
      throw new IllegalArgumentException(
          "Agreement tolerance must be a nonnegative daily-sales amount with at most four decimal places and ten integer digits.");
    }
    if (input.strategy() == null || !STRATEGIES.contains(input.strategy())) {
      throw new IllegalArgumentException("Unknown strategy: " + input.strategy());
    }
    if ("custom".equals(input.strategy())
        && (input.customLogic() == null || !CUSTOM_LOGIC.contains(input.customLogic()))) {
      throw new IllegalArgumentException("Unknown custom logic: " + input.customLogic());
    }
    if (Boolean.FALSE.equals(input.flagDifferences()) && !"priority".equals(input.strategy())) {
      throw new IllegalArgumentException("Only a source order can stop flagging differences.");
    }
    if ("priority".equals(input.strategy())
        && (input.sourcePriority() == null || input.sourcePriority().isEmpty())) {
      throw new IllegalArgumentException("Priority strategy requires a source order.");
    }
  }

  private ResolutionRuleView toView(ResolutionRule r) {
    return new ResolutionRuleView(
        r.id(),
        r.entityType(),
        r.fieldKey(),
        r.strategy(),
        r.sourcePriority(),
        r.customLogic(),
        r.recordedAt(),
        r.actorEmail(),
        r.agreementTolerance(),
        r.agreementTolerancePercent(),
        r.flagDifferences());
  }

  public record RuleInput(
      String entityType,
      String fieldKey,
      String strategy,
      String customLogic,
      List<String> sourcePriority,
      java.math.BigDecimal agreementTolerance,
      Boolean flagDifferences) {
    public RuleInput(
        String entityType,
        String fieldKey,
        String strategy,
        String customLogic,
        List<String> sourcePriority,
        java.math.BigDecimal agreementTolerance) {
      this(entityType, fieldKey, strategy, customLogic, sourcePriority, agreementTolerance, null);
    }

    public RuleInput(
        String entityType,
        String fieldKey,
        String strategy,
        String customLogic,
        List<String> sourcePriority) {
      this(entityType, fieldKey, strategy, customLogic, sourcePriority, null, null);
    }
  }
}
