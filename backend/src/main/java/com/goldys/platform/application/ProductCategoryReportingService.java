package com.goldys.platform.application;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.classification.AssignmentStatus;
import com.goldys.platform.classification.ProductCategoryQuery;
import com.goldys.platform.classification.ProductCategoryService;
import com.goldys.platform.classification.ProductClassificationService;
import com.goldys.platform.semantic.AssignmentView;
import com.goldys.platform.semantic.CategoryNode;
import com.goldys.platform.semantic.CategorySales;
import com.goldys.platform.semantic.CategorySuggestionView;
import com.goldys.platform.semantic.ClassificationRunView;
import com.goldys.platform.semantic.DendrogramNode;
import com.goldys.platform.semantic.ProductCategoryMetricsQuery;
import com.goldys.platform.semantic.ProductPoint;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class ProductCategoryReportingService {
  private static final ResourceKey RESOURCE = new ResourceKey("products.category");

  private final ProductCategoryQuery query;
  private final ProductCategoryMetricsQuery metrics;
  private final ProductCategoryService categories;
  private final ProductClassificationService classification;
  private final PermissionService permissions;

  public ProductCategoryReportingService(
      ProductCategoryQuery query,
      ProductCategoryMetricsQuery metrics,
      ProductCategoryService categories,
      ProductClassificationService classification,
      PermissionService permissions) {
    this.query = query;
    this.metrics = metrics;
    this.categories = categories;
    this.classification = classification;
    this.permissions = permissions;
  }

  public List<CategorySales> salesByCategory(UserRole role, LocalDate from, LocalDate to) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return metrics.salesByCategory(from, to);
  }

  public List<CategoryNode> taxonomy(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.taxonomy();
  }

  public List<DendrogramNode> dendrogram(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.dendrogram();
  }

  public List<ProductPoint> embeddingSpace(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.embeddingSpace();
  }

  public List<AssignmentView> assignments(UserRole role, String status) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.assignments(status == null ? null : AssignmentStatus.valueOf(status));
  }

  public List<ClassificationRunView> listRuns(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return classification.listRuns();
  }

  public void runClassification(UserRole role, String kind) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    switch (kind == null ? "" : kind.toUpperCase(Locale.ROOT)) {
      case "CLUSTER" -> classification.runClustering();
      case "ASSIGN" -> classification.runAssignment();
      case "FULL" -> classification.runFull();
      default -> throw new IllegalArgumentException("Unknown classification run kind: " + kind);
    }
  }

  public com.goldys.platform.semantic.ClassificationPreview preview(UserRole role, UUID id) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return classification.preview(id);
  }

  public List<CategorySuggestionView> listSuggestions(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return query.suggestions();
  }

  public CategorySuggestionView addSuggestion(UserRole role, String name, String groupName) {
    return categories.addSuggestion(role, name, groupName);
  }

  public void updateSuggestion(UserRole role, UUID id, String name, String groupName) {
    categories.updateSuggestion(role, id, name, groupName);
  }

  public void deleteSuggestion(UserRole role, UUID id) {
    categories.deleteSuggestion(role, id);
  }

  public List<CategoryNode> applySuggestions(UserRole role) {
    return categories.applySuggestions(role);
  }

  public CategoryNode create(
      UserRole role, String name, String groupName, int displayOrder, String description) {
    if (name == null || name.isBlank()) {
      throw new IllegalArgumentException("Category name must not be blank");
    }
    return categories.create(role, name, groupName, displayOrder, description);
  }

  public void rename(UserRole role, UUID id, String name) {
    categories.rename(role, id, name);
  }

  public void describe(UserRole role, UUID id, String description) {
    categories.describe(role, id, description);
  }

  public void regroup(UserRole role, UUID id, String groupName) {
    categories.regroup(role, id, groupName);
  }

  public void move(UserRole role, String productNameKey, UUID categoryId) {
    categories.move(role, productNameKey, categoryId);
  }

  public void clearOverride(UserRole role, String productNameKey) {
    categories.clearOverride(role, productNameKey);
  }

  public void delete(UserRole role, UUID id) {
    categories.delete(role, id);
  }
}
