package com.goldys.platform.classification;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.semantic.CategoryNode;
import com.goldys.platform.semantic.CategorySuggestionView;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductCategoryService {

  private static final ResourceKey RESOURCE = new ResourceKey("products.category");
  private static final Clock CLOCK = Clock.systemUTC();

  private final ProductCategoryRepository categories;
  private final ProductCategoryAssignmentRepository assignments;
  private final CategorySuggestionRepository suggestions;
  private final PermissionService permissions;

  public ProductCategoryService(
      ProductCategoryRepository categories,
      ProductCategoryAssignmentRepository assignments,
      CategorySuggestionRepository suggestions,
      PermissionService permissions) {
    this.categories = categories;
    this.assignments = assignments;
    this.suggestions = suggestions;
    this.permissions = permissions;
  }

  @Transactional
  public CategoryNode create(
      UserRole role, String name, String groupName, int displayOrder, String description) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    ProductCategory saved =
        categories.save(ProductCategory.create(name, groupName, displayOrder, description));
    return new CategoryNode(saved.id(), saved.name(), saved.groupName(), 0, saved.description());
  }

  @Transactional
  public void rename(UserRole role, UUID id, String name) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    ProductCategory category =
        categories
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("No category with id " + id));
    categories
        .findByName(name)
        .filter(other -> !other.id().equals(id))
        .ifPresent(
            other -> {
              throw new IllegalArgumentException("Category name already exists: " + name);
            });
    category.rename(name);
  }

  @Transactional
  public void regroup(UserRole role, UUID id, String groupName) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    ProductCategory category =
        categories
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("No category with id " + id));
    category.regroup(groupName);
  }

  @Transactional
  public void describe(UserRole role, UUID id, String description) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    categories
        .findById(id)
        .orElseThrow(() -> new IllegalArgumentException("Unknown category"))
        .describe(description);
  }

  @Transactional
  public void move(UserRole role, String productNameKey, UUID categoryId) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    if (!categories.existsById(categoryId)) throw new IllegalArgumentException("Unknown category");
    Instant now = CLOCK.instant();
    ProductCategoryAssignment assignment =
        assignments
            .findById(productNameKey)
            .orElseGet(() -> ProductCategoryAssignment.create(productNameKey, now));
    assignment.markAssigned(categoryId, null, AssignmentSource.MANUAL, now);
    assignments.save(assignment);
  }

  @Transactional
  public void clearOverride(UserRole role, String productNameKey) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    assignments
        .findById(productNameKey)
        .ifPresent(assignment -> assignment.markUnassigned(CLOCK.instant()));
  }

  @Transactional
  public CategorySuggestionView addSuggestion(UserRole role, String name, String groupName) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    int order = (int) suggestions.count();
    CategorySuggestion saved =
        suggestions.save(CategorySuggestion.create(null, name, groupName, order, null));
    return new CategorySuggestionView(
        saved.id(),
        saved.runId(),
        saved.name(),
        saved.groupName(),
        saved.displayOrder(),
        saved.hint());
  }

  @Transactional
  public void updateSuggestion(UserRole role, UUID id, String name, String groupName) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    CategorySuggestion suggestion =
        suggestions
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("No suggestion with id " + id));
    if (name != null) {
      suggestion.rename(name);
    }
    if (groupName != null) {
      suggestion.regroup(groupName.isEmpty() ? null : groupName);
    }
  }

  @Transactional
  public void deleteSuggestion(UserRole role, UUID id) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    suggestions.deleteById(id);
  }

  @Transactional
  public List<CategoryNode> applySuggestions(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    List<CategoryNode> created = new ArrayList<>();
    Set<String> createdNames = new HashSet<>();
    for (CategorySuggestion suggestion : suggestions.findAllByOrderByDisplayOrderAsc()) {
      if (categories.findByName(suggestion.name()).isEmpty()
          && createdNames.add(suggestion.name())) {
        ProductCategory category =
            categories.save(
                ProductCategory.create(
                    suggestion.name(), suggestion.groupName(), suggestion.displayOrder(), null));
        created.add(new CategoryNode(category.id(), category.name(), category.groupName(), 0));
      }
    }
    suggestions.deleteAll();
    return created;
  }

  @Transactional
  public void delete(UserRole role, UUID id) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    ProductCategory category =
        categories
            .findById(id)
            .orElseThrow(() -> new IllegalArgumentException("No category with id " + id));
    Instant now = CLOCK.instant();
    for (ProductCategoryAssignment assignment : assignments.findAll()) {
      if (id.equals(assignment.categoryId())) {
        assignment.markUnassigned(now);
      }
    }
    categories.delete(category);
  }
}
