package com.goldys.platform.auth;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;
import org.springframework.stereotype.Service;

@Service
public class PermissionService {
  private final PermissionLookup lookup;
  private final ScopedValue<Set<Check>> evidence = ScopedValue.newInstance();

  public record Check(
      UserRole role, ResourceKey resource, PermissionAction action, boolean allowed) {}

  public record Observed<T>(T value, List<Check> checks) {}

  public <T> Observed<T> observe(Supplier<T> operation) {
    if (evidence.isBound()) throw new IllegalStateException("Nested permission observation");
    Set<Check> checks = new LinkedHashSet<>();
    T value = ScopedValue.where(evidence, checks).call(operation::get);
    return new Observed<>(value, List.copyOf(checks));
  }

  public PermissionService(PermissionLookup lookup) {
    this.lookup = lookup;
  }

  public void require(UserRole role, ResourceKey resource, PermissionAction action) {
    if (!isAllowed(role, resource, action)) {
      throw AccessDeniedException.forResource(resource.value());
    }
  }

  public boolean isAllowed(UserRole role, ResourceKey resource, PermissionAction action) {
    boolean allowed = lookup.isAllowed(role, resource, action);
    if (evidence.isBound()) evidence.get().add(new Check(role, resource, action, allowed));
    return allowed;
  }
}
