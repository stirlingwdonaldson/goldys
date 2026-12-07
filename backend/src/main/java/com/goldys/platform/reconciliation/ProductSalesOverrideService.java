package com.goldys.platform.reconciliation;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalProductSalesQuery;
import com.goldys.platform.canonical.ProductSalesWriteLock;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductSalesOverrideService {
  private static final ResourceKey RESOURCE = new ResourceKey("reconciliation.sales");
  private static final Clock CLOCK = Clock.systemUTC();

  private final ProductSalesOverrideRepository repository;
  private final PermissionService permissions;
  private final CanonicalProductSalesQuery productSales;
  private final ProductSalesProjector projector;
  private final ProductSalesWriteLock writeLock;

  public ProductSalesOverrideService(
      ProductSalesOverrideRepository repository,
      PermissionService permissions,
      CanonicalProductSalesQuery productSales,
      ProductSalesProjector projector,
      ProductSalesWriteLock writeLock) {
    this.repository = repository;
    this.permissions = permissions;
    this.productSales = productSales;
    this.projector = projector;
    this.writeLock = writeLock;
  }

  @Transactional
  public ProductSalesOverride save(
      UserRole actor,
      String actorEmail,
      LocalDate date,
      String productNameKey,
      String source,
      String reason) {
    permissions.require(actor, RESOURCE, PermissionAction.WRITE);
    writeLock.acquire();

    boolean sourceKnown =
        productSales.currentProductSalesForDate(date).stream()
            .anyMatch(
                s -> s.sourceSystem().equals(source) && s.productNameKey().equals(productNameKey));
    if (!sourceKnown) {
      throw new IllegalArgumentException(
          "No data from source '" + source + "' for product '" + productNameKey + "' on " + date);
    }

    Instant now = CLOCK.instant();
    Optional<ProductSalesOverride> current = repository.lockCurrent(productNameKey, date);
    if (current.isPresent()) {
      current.get().supersede(now);
      repository.saveAndFlush(current.get());
    }
    ProductSalesOverride saved =
        repository.save(
            ProductSalesOverride.create(date, productNameKey, source, reason, actorEmail, now));
    projector.recompute(productNameKey, date);
    return saved;
  }

  public Optional<String> currentAuthoritativeSource(LocalDate date, String productNameKey) {
    return repository
        .findCurrent(productNameKey, date)
        .map(ProductSalesOverride::authoritativeSource);
  }

  public Optional<OverrideDetail> latestFor(LocalDate date, String productNameKey) {
    return repository
        .findCurrent(productNameKey, date)
        .map(
            o ->
                new OverrideDetail(
                    o.authoritativeSource(), o.reason(), o.actorEmail(), o.recordedAt()));
  }

  public record OverrideDetail(
      String authoritativeSource, String reason, String actorEmail, Instant recordedAt) {}
}
