package com.goldys.platform.reconciliation;

import com.goldys.platform.canonical.CanonicalProductSalesQuery;
import com.goldys.platform.canonical.ProductSalesView;
import com.goldys.platform.canonical.ProductSalesWriteLock;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.metrics.OperationalMetrics;
import io.micrometer.core.instrument.Timer;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductSalesProjector {
  private static final String ENTITY_TYPE = "product_sales";
  private static final String FIELD_KEY = "product_sales";
  private static final String SEP = "\u0000";
  private static final Clock CLOCK = Clock.systemUTC();

  private final CanonicalProductSalesQuery productSales;
  private final ProductSalesOverrideRepository overrides;
  private final ResolutionRuleRepository rules;
  private final ResolvedProductSalesRepository resolved;
  private final ReconciliationExceptionRowRepository exceptions;
  private final OperationalMetrics metrics;
  private final ProductSalesWriteLock writeLock;
  private final VenueClock venueClock;

  public ProductSalesProjector(
      CanonicalProductSalesQuery productSales,
      ProductSalesOverrideRepository overrides,
      ResolutionRuleRepository rules,
      ResolvedProductSalesRepository resolved,
      ReconciliationExceptionRowRepository exceptions,
      OperationalMetrics metrics,
      ProductSalesWriteLock writeLock,
      VenueClock venueClock) {
    this.venueClock = venueClock;
    this.productSales = productSales;
    this.overrides = overrides;
    this.rules = rules;
    this.resolved = resolved;
    this.exceptions = exceptions;
    this.metrics = metrics;
    this.writeLock = writeLock;
  }

  @Transactional
  public void recompute(String productNameKey, LocalDate date) {
    writeLock.acquire();
    List<ProductSourceTotal> sources = sourcesFor(date, productNameKey);
    Optional<String> overrideSource =
        overrides.findCurrent(productNameKey, date).map(ProductSalesOverride::authoritativeSource);
    Optional<ProductSalesResolver.Result> result =
        ProductSalesResolver.resolve(sources, overrideSource, ruleFor(productNameKey));

    Instant now = CLOCK.instant();
    if (result.isPresent()) {
      upsertResolved(productNameKey, date, result.get(), now);
    } else {
      resolved.findByTradingDateAndProductNameKey(date, productNameKey).ifPresent(resolved::delete);
    }
    reconcileException(productNameKey, date, result, now);
  }

  @Transactional
  public void recomputeAll() {
    writeLock.acquire();
    Timer.Sample sample = metrics.start();
    try {
      rebuildAll();
    } finally {
      metrics.stopProjection(sample, ENTITY_TYPE);
    }
  }

  private void rebuildAll() {
    resolved.deleteAllInBatch();
    Map<String, ReconciliationExceptionRow> existingExceptions = new HashMap<>();
    for (ReconciliationExceptionRow e :
        exceptions.findByEntityTypeOrderByTradingDateAsc(ENTITY_TYPE)) {
      existingExceptions.put(e.tradingDate() + SEP + e.entityKey(), e);
    }

    Map<String, List<ProductSourceTotal>> byPair = new HashMap<>();
    for (ProductSalesView v : productSales.currentProductSales()) {
      if (!finished(v)) continue;
      byPair
          .computeIfAbsent(v.tradingDate() + SEP + v.productNameKey(), k -> new ArrayList<>())
          .add(
              new ProductSourceTotal(
                  v.sourceSystem(), v.quantitySold(), v.amount(), v.recordedAt()));
    }
    Map<String, String> overrideByPair = new HashMap<>();
    for (ProductSalesOverride o : overrides.findAllCurrent()) {
      overrideByPair.put(o.tradingDate() + SEP + o.productNameKey(), o.authoritativeSource());
    }
    Map<String, ResolutionRule> ruleByFieldKey = new HashMap<>();
    for (ResolutionRule r : rules.findByEntityTypeAndSupersededAtIsNull(ENTITY_TYPE)) {
      ruleByFieldKey.putIfAbsent(r.fieldKey(), r);
    }
    ResolutionRule catchAll = ruleByFieldKey.get("*");

    Instant now = CLOCK.instant();
    List<ResolvedProductSales> resolvedRows = new ArrayList<>();
    List<ReconciliationExceptionRow> exceptionRows = new ArrayList<>();
    for (Map.Entry<String, List<ProductSourceTotal>> e : byPair.entrySet()) {
      String[] parts = e.getKey().split(SEP);
      LocalDate date = LocalDate.parse(parts[0]);
      String product = parts[1];
      Optional<ResolutionRule> rule =
          Optional.ofNullable(ruleByFieldKey.get(product)).or(() -> Optional.ofNullable(catchAll));
      ProductSalesResolver.resolve(
              e.getValue(), Optional.ofNullable(overrideByPair.get(e.getKey())), rule)
          .ifPresent(
              r -> {
                resolvedRows.add(
                    new ResolvedProductSales(
                        date,
                        product,
                        r.quantitySold(),
                        r.amount(),
                        r.resolutionType(),
                        r.authoritativeSource(),
                        r.hasConflict(),
                        now));
                if (r.hasConflict()) {
                  ReconciliationExceptionRow existing = existingExceptions.remove(e.getKey());
                  if (existing == null) {
                    exceptionRows.add(
                        new ReconciliationExceptionRow(
                            ENTITY_TYPE, product, FIELD_KEY, date, r.resolutionType(), now));
                  } else {
                    existing.changeStatus(r.resolutionType());
                  }
                }
              });
    }
    resolved.saveAll(resolvedRows);
    exceptions.deleteAll(existingExceptions.values());
    exceptions.saveAll(exceptionRows);
  }

  private List<ProductSourceTotal> sourcesFor(LocalDate date, String productNameKey) {
    return productSales.currentProductSalesForDateAndProduct(date, productNameKey).stream()
        .filter(this::finished)
        .map(
            v ->
                new ProductSourceTotal(
                    v.sourceSystem(), v.quantitySold(), v.amount(), v.recordedAt()))
        .toList();
  }

  private boolean finished(ProductSalesView v) {
    return TradingDayCapture.afterDayEnded(v.tradingDate(), v.recordedAt(), venueClock.zone());
  }

  private Optional<ResolutionRule> ruleFor(String productNameKey) {
    Optional<ResolutionRule> specific = rules.findCurrent(ENTITY_TYPE, productNameKey);
    return specific.isPresent() ? specific : rules.findCurrent(ENTITY_TYPE, "*");
  }

  private void upsertResolved(
      String product, LocalDate date, ProductSalesResolver.Result r, Instant now) {
    Optional<ResolvedProductSales> existing =
        resolved.findByTradingDateAndProductNameKey(date, product);
    if (existing.isPresent()) {
      existing
          .get()
          .replace(
              r.quantitySold(),
              r.amount(),
              r.resolutionType(),
              r.authoritativeSource(),
              r.hasConflict(),
              now);
    } else {
      resolved.save(
          new ResolvedProductSales(
              date,
              product,
              r.quantitySold(),
              r.amount(),
              r.resolutionType(),
              r.authoritativeSource(),
              r.hasConflict(),
              now));
    }
  }

  private void reconcileException(
      String product, LocalDate date, Optional<ProductSalesResolver.Result> result, Instant now) {
    List<ReconciliationExceptionRow> existing =
        exceptions.findByEntityTypeAndEntityKeyAndTradingDate(ENTITY_TYPE, product, date);
    if (result.isPresent() && result.get().hasConflict()) {
      String status = result.get().resolutionType();
      if (existing.isEmpty()) {
        exceptions.save(
            new ReconciliationExceptionRow(ENTITY_TYPE, product, FIELD_KEY, date, status, now));
      } else if (!status.equals(existing.get(0).status())) {
        existing.get(0).changeStatus(status);
      }
    } else if (!existing.isEmpty()) {
      exceptions.deleteAll(existing);
    }
  }
}
