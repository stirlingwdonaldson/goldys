package com.goldys.platform.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.AccessDeniedException;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.dashboard.DashboardFilters;
import com.goldys.platform.dashboard.DashboardTemplate;
import com.goldys.platform.dashboard.DashboardTemplateCatalog;
import com.goldys.platform.dashboard.DashboardWidgetValidator;
import com.goldys.platform.dashboard.SavedDashboard;
import com.goldys.platform.dashboard.SavedDashboardRepository;
import com.goldys.platform.dashboard.SavedDashboardRevision;
import com.goldys.platform.dashboard.SavedDashboardRevisionRepository;
import com.goldys.platform.dashboard.SavedDashboardShare;
import com.goldys.platform.dashboard.SavedDashboardShareRepository;
import com.goldys.platform.dashboard.SavedWidget;
import com.goldys.platform.dashboard.Visibility;
import com.goldys.platform.query.SavedQueryService;
import com.goldys.platform.reporting.WidgetRenderer;
import com.goldys.platform.semantic.FreshnessState;
import com.goldys.platform.semantic.TrustState;
import com.goldys.platform.semantic.TrustSummary;
import com.goldys.platform.semantic.catalog.Comparison;
import com.goldys.platform.semantic.catalog.Dimension;
import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricDefinition;
import com.goldys.platform.semantic.catalog.MetricExecutionLimits;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricResult;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import com.goldys.platform.semantic.query.QueryResult;
import com.goldys.platform.semantic.query.ResultColumn;
import com.goldys.platform.widget.Column;
import com.goldys.platform.widget.TableWidgetSpec;
import com.goldys.platform.widget.WidgetSpec;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SavedDashboardApplicationService {
  private static final ResourceKey RESOURCE = new ResourceKey("dashboards");
  private static final String LAYOUT_GRID = "grid";
  private static final int DOCUMENT_SCHEMA_VERSION = 2;
  private static final Clock CLOCK = Clock.systemUTC();
  private static final Duration AUTOSAVE_WINDOW = Duration.ofMinutes(10);

  private final SavedDashboardRepository repository;
  private final MetricCatalog catalog;
  private final DashboardWidgetValidator widgetValidator;
  private final WidgetRenderer renderer;
  private final ObjectMapper mapper;
  private final PermissionService permissions;
  private final SavedDashboardRevisionRepository revisionsRepository;
  private final SavedDashboardShareRepository shares;
  private final MetricQueryService metricQueryService;
  private final DashboardTemplateCatalog templateCatalog;
  private final SavedQueryService savedQueries;

  public SavedDashboardApplicationService(
      SavedDashboardRepository repository,
      MetricCatalog catalog,
      DashboardWidgetValidator widgetValidator,
      WidgetRenderer renderer,
      ObjectMapper mapper,
      PermissionService permissions,
      SavedDashboardRevisionRepository revisionsRepository,
      SavedDashboardShareRepository shares,
      MetricQueryService metricQueryService,
      DashboardTemplateCatalog templateCatalog,
      SavedQueryService savedQueries) {
    this.repository = repository;
    this.catalog = catalog;
    this.widgetValidator = widgetValidator;
    this.renderer = renderer;
    this.mapper = mapper;
    this.permissions = permissions;
    this.revisionsRepository = revisionsRepository;
    this.shares = shares;
    this.metricQueryService = metricQueryService;
    this.templateCatalog = templateCatalog;
    this.savedQueries = savedQueries;
  }

  public List<DashboardSummary> list(UserRole role, String email) {
    return repository.findAllByOrderByUpdatedAtDesc().stream()
        .filter(d -> isVisible(role, email, d))
        .map(
            d ->
                new DashboardSummary(
                    d.id(),
                    d.title(),
                    d.description(),
                    d.createdBy(),
                    d.pinned(),
                    d.visibility().name(),
                    d.updatedAt().toString()))
        .toList();
  }

  public DashboardDocument get(UserRole role, String email, UUID id) {
    SavedDashboard dashboard = requireVisible(role, email, id);
    boolean editable = dashboard.createdBy().equals(email);
    if (!editable) {
      try {
        permissions.require(role, RESOURCE, PermissionAction.WRITE);
        editable = true;
      } catch (AccessDeniedException ignored) {
      }
    }
    return toDocument(dashboard, editable);
  }

  @Transactional
  public DashboardDocument create(UserRole role, String actorEmail, DashboardInput input) {
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    validate(input, false);
    SavedDashboard saved =
        repository.save(
            SavedDashboard.create(
                input.title(),
                input.description(),
                input.layout(),
                input.widgets(),
                input.filters(),
                input.visibility(),
                actorEmail,
                CLOCK.instant()));
    writeRevision(saved, actorEmail);
    return toDocument(saved);
  }

  public List<DashboardTemplate> templates() {
    return templateCatalog.templates();
  }

  public List<DashboardMetric> metrics(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return catalog.ids().stream()
        .sorted(java.util.Comparator.comparing(MetricId::value))
        .map(id -> toDashboardMetric(role, catalog.definition(id)))
        .toList();
  }

  private DashboardMetric toDashboardMetric(UserRole role, MetricDefinition d) {
    String denied =
        catalog.requiredPermissions(d.id()).stream()
            .sorted()
            .filter(
                resource ->
                    !permissions.isAllowed(role, new ResourceKey(resource), PermissionAction.READ))
            .findFirst()
            .orElse(null);
    return new DashboardMetric(
        d.id(),
        d.name(),
        d.definition(),
        d.unit(),
        d.sourceDomain(),
        d.validDimensions().stream().sorted().toList(),
        d.allowedGrains().stream().sorted().toList(),
        widgetValidator.renderTypesFor(d.id()),
        denied);
  }

  @Transactional
  public DashboardDocument instantiate(UserRole role, String email, String templateId) {
    DashboardTemplate template = templateCatalog.byId(templateId);
    return create(
        role,
        email,
        new DashboardInput(
            template.name(),
            template.description(),
            LAYOUT_GRID,
            DashboardFilters.empty(),
            Visibility.PRIVATE,
            template.widgets()));
  }

  @Transactional
  public DashboardDocument update(UserRole role, String email, UUID id, DashboardInput input) {
    return update(role, email, id, input, false);
  }

  @Transactional
  public DashboardDocument update(
      UserRole role, String email, UUID id, DashboardInput input, boolean autosave) {
    SavedDashboard dashboard = requireEditable(role, email, id);
    if (autosave) {
      Optional<SavedDashboardRevision> open = openAutosaveRevision(dashboard, email);
      if (open.isPresent()) return applyAutosave(dashboard, open.get(), input);
    }
    return applyUpdate(dashboard, email, input, false);
  }

  private Optional<SavedDashboardRevision> openAutosaveRevision(
      SavedDashboard dashboard, String email) {
    return revisionsRepository
        .findTopByDashboardIdOrderByRevisionDesc(dashboard.id())
        .filter(r -> r.revision() > 1 && r.revision() == dashboard.currentRevision())
        .filter(r -> r.createdBy().equals(email))
        .filter(r -> !r.createdAt().plus(AUTOSAVE_WINDOW).isBefore(CLOCK.instant()));
  }

  private DashboardDocument applyAutosave(
      SavedDashboard dashboard, SavedDashboardRevision revision, DashboardInput input) {
    validate(input, false);
    dashboard.update(
        input.title(),
        input.description(),
        input.layout(),
        input.widgets(),
        input.filters(),
        input.visibility(),
        CLOCK.instant());
    revision.replaceDocument(revisionDocument(dashboard));
    revisionsRepository.save(revision);
    return toDocument(dashboard);
  }

  private DashboardDocument applyUpdate(
      SavedDashboard dashboard, String email, DashboardInput input, boolean restoring) {
    validate(input, restoring);
    dashboard.update(
        input.title(),
        input.description(),
        input.layout(),
        input.widgets(),
        input.filters(),
        input.visibility(),
        CLOCK.instant());
    dashboard.incrementRevision();
    writeRevision(dashboard, email);
    return toDocument(dashboard);
  }

  public List<DashboardRevisionSummary> revisions(UserRole role, String email, UUID id) {
    requireVisible(role, email, id);
    return revisionsRepository.findByDashboardIdOrderByRevisionDesc(id).stream()
        .map(r -> new DashboardRevisionSummary(r.revision(), r.createdBy(), r.createdAt()))
        .toList();
  }

  @Transactional
  public DashboardDocument restore(UserRole role, String email, UUID id, int revision) {
    requireEditable(role, email, id);
    SavedDashboardRevision rev = findRevision(id, revision);
    RevisionSnapshot snapshot = readSnapshot(rev.document());
    DashboardDocument doc = snapshot.document();
    DashboardInput input =
        new DashboardInput(
            doc.title(),
            doc.description(),
            doc.layout(),
            doc.filters(),
            doc.visibility(),
            doc.widgets());
    shares.deleteAll(shares.findByDashboardId(id));
    for (ShareSnapshot s : snapshot.shares()) {
      shares.save(SavedDashboardShare.create(id, s.department(), s.seniority()));
    }

    return applyUpdate(requireEditable(role, email, id), email, input, true);
  }

  @Transactional
  public void delete(UserRole role, String email, UUID id) {
    requireEditable(role, email, id);
    repository.deleteById(id);
  }

  @Transactional
  public DashboardSharing setSharing(
      UserRole role, String email, UUID id, Visibility visibility, List<UserRole> roles) {
    SavedDashboard dashboard = requireEditable(role, email, id);
    if (visibility == null) {
      throw new IllegalArgumentException("Dashboard visibility is required.");
    }
    dashboard.setVisibility(visibility);
    shares.deleteAll(shares.findByDashboardId(id));
    for (UserRole r : roles) {
      shares.save(SavedDashboardShare.create(id, r.department().value(), r.seniority().value()));
    }
    return new DashboardSharing(visibility, roles);
  }

  public DashboardSharing sharing(UserRole role, String email, UUID id) {
    SavedDashboard d = requireVisible(role, email, id);
    List<UserRole> roles =
        shares.findByDashboardId(id).stream()
            .map(
                s ->
                    new UserRole(
                        new DepartmentCode(s.department()), new SeniorityCode(s.seniority())))
            .toList();
    return new DashboardSharing(d.visibility(), roles);
  }

  @Transactional
  public DashboardDocument pin(UserRole role, String email, UUID id) {
    SavedDashboard d = requireEditable(role, email, id);
    d.setPinned(!d.pinned());
    repository.save(d);
    return toDocument(d);
  }

  public List<RenderedWidget> render(UserRole role, String email, UUID id) {
    SavedDashboard d = requireVisible(role, email, id);
    try {
      MetricExecutionLimits.validateWork(
          d.widgets().stream()
              .flatMap(w -> w.queries().stream())
              .map(q -> merge(q, d.filters(), catalog))
              .toList());
    } catch (IllegalArgumentException unsupported) {
      return d.widgets().stream()
          .filter(w -> !w.isText())
          .map(
              w ->
                  new RenderedWidget(
                      w.id(),
                      null,
                      null,
                      null,
                      List.of("Dashboard unavailable: " + unsupported.getMessage())))
          .toList();
    }
    return d.widgets().stream()
        .filter(w -> !w.isText())
        .map(w -> renderWidget(role, w, d.filters()))
        .toList();
  }

  private RenderedWidget renderWidget(UserRole role, SavedWidget w, DashboardFilters filters) {
    if (w.savedQueryId() != null) {
      return renderQueryWidget(role, w, filters);
    }
    List<MetricResult> results = new ArrayList<>();
    for (MetricQuery q : w.queries()) {
      MetricQuery merged = merge(q, filters, catalog);
      if ((w.renderType().equals("stat") || w.renderType().equals("table"))
          && catalog
              .definition(merged.metric())
              .allowedGrains()
              .contains(com.goldys.platform.semantic.catalog.TimeGrain.TOTAL)) {
        merged =
            new MetricQuery(
                merged.metric(),
                merged.range(),
                com.goldys.platform.semantic.catalog.TimeGrain.TOTAL,
                merged.dimensions(),
                merged.comparison());
      }
      String perm = catalog.definition(merged.metric()).requiredPermission();
      try {
        for (String resource : catalog.requiredPermissions(merged.metric())) {
          permissions.require(role, new ResourceKey(resource), PermissionAction.READ);
        }
        catalog.validateQuery(merged);
        catalog.validatePresentation(merged.metric(), w.renderType());
        if (merged.comparison() != null) {
          return new RenderedWidget(
              w.id(),
              null,
              null,
              null,
              List.of(
                  "Dashboard period comparisons are not supported yet. Remove the comparison."));
        }
        results.add(metricQueryService.query(merged));
      } catch (AccessDeniedException e) {
        return new RenderedWidget(w.id(), null, perm, null, List.of("Not permitted: " + perm));
      } catch (IllegalArgumentException unavailable) {
        return new RenderedWidget(
            w.id(), null, null, null, List.of("Widget unavailable: " + unavailable.getMessage()));
      }
    }
    WidgetSpec spec = renderer.render(w.id(), w.renderType(), results);
    TrustSummary trust = aggregateTrust(results);
    return new RenderedWidget(
        w.id(),
        spec,
        null,
        trust,
        results.stream().flatMap(result -> result.notices().stream()).distinct().toList());
  }

  private RenderedWidget renderQueryWidget(UserRole role, SavedWidget w, DashboardFilters filters) {
    try {
      QueryResult result = savedQueries.runForViewer(role, w.savedQueryId());
      List<String> notices = new ArrayList<>(result.notices());
      if (filters.dateRange() != null
          || filters.comparison() != null
          || !filters.dimensions().isEmpty())
        notices.add(
            "Saved query uses its saved filters; dashboard period and dimension filters do not apply");
      return new RenderedWidget(w.id(), toTableWidget(w.id(), result), null, null, notices);
    } catch (AccessDeniedException e) {
      return new RenderedWidget(
          w.id(), null, "query", null, List.of("Saved query unavailable or not permitted"));
    } catch (IllegalArgumentException e) {
      return new RenderedWidget(
          w.id(), null, "query", null, List.of("Saved query unavailable or not permitted"));
    }
  }

  private TableWidgetSpec toTableWidget(String id, QueryResult result) {
    List<Column> columns = new ArrayList<>();
    for (ResultColumn c : result.columns()) {
      columns.add(new Column(c.name(), c.name(), unitFormat(c.unit())));
    }
    List<Map<String, Object>> rows = new ArrayList<>();
    for (List<Object> row : result.rows()) {
      Map<String, Object> map = new LinkedHashMap<>();
      for (int i = 0; i < result.columns().size(); i++) {
        map.put(result.columns().get(i).name(), row.get(i));
      }
      rows.add(map);
    }
    return new TableWidgetSpec(id, "Saved query", null, columns, rows, null);
  }

  private static String unitFormat(String unit) {
    if ("AUD".equals(unit)) return "currency";
    if ("%".equals(unit)) return "percent";
    return null;
  }

  private static TrustSummary aggregateTrust(List<MetricResult> results) {
    if (results.size() == 1) {
      return results.get(0).provenance().trust();
    }
    MetricResult worst = null;
    TrustState worstState = null;
    FreshnessState worstFreshness = null;
    for (MetricResult result : results) {
      TrustSummary trust = result.provenance().trust();
      if (trust == null) continue;
      if (worstState == null || trust.state().ordinal() > worstState.ordinal()) {
        worstState = trust.state();
        worst = result;
      }
      if (worstFreshness == null
          || freshnessRank(trust.freshness()) > freshnessRank(worstFreshness)) {
        worstFreshness = trust.freshness();
      }
    }
    if (worst == null) {
      return null;
    }
    TrustSummary base = worst.provenance().trust();
    return new TrustSummary(
        worstState,
        worstFreshness,
        base.authoritativeSource(),
        base.resolvedAt(),
        base.lastIngestionAt(),
        base.threshold());
  }

  private static int freshnessRank(FreshnessState freshness) {
    return switch (freshness) {
      case FRESH -> 0;
      case UNKNOWN -> 1;
      case STALE -> 2;
      case SOURCE_FAILURE -> 3;
    };
  }

  private SavedDashboard requireVisible(UserRole role, String email, UUID id) {
    SavedDashboard d = requireDashboard(id);
    if (d.createdBy().equals(email)) return d;
    switch (d.visibility()) {
      case PRIVATE -> throw AccessDeniedException.forResource("dashboard");
      case SHARED -> {
        if (!isSharedWith(role, id)) throw AccessDeniedException.forResource("dashboard");
      }
      case ORG_WIDE -> {}
    }
    permissions.require(role, RESOURCE, PermissionAction.READ);
    return d;
  }

  private SavedDashboard requireEditable(UserRole role, String email, UUID id) {
    SavedDashboard d = requireDashboard(id);
    if (d.createdBy().equals(email)) return d;
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
    return d;
  }

  private boolean isVisible(UserRole role, String email, SavedDashboard d) {
    if (d.createdBy().equals(email)) return true;
    return switch (d.visibility()) {
      case PRIVATE -> false;
      case SHARED -> isSharedWith(role, d.id()) && canRead(role);
      case ORG_WIDE -> canRead(role);
    };
  }

  private boolean isSharedWith(UserRole role, UUID id) {
    return shares.findByDashboardId(id).stream()
        .anyMatch(
            s ->
                s.department().equals(role.department().value())
                    && s.seniority().equals(role.seniority().value()));
  }

  private boolean canRead(UserRole role) {
    try {
      permissions.require(role, RESOURCE, PermissionAction.READ);
      return true;
    } catch (AccessDeniedException e) {
      return false;
    }
  }

  static MetricQuery merge(MetricQuery q, DashboardFilters f, MetricCatalog catalog) {
    TimeRange range = f.dateRange() != null ? f.dateRange() : q.range();
    Comparison comparison = f.comparison() != null ? f.comparison() : q.comparison();
    Set<Dimension> valid = catalog.definition(q.metric()).validDimensions();
    Set<Dimension> dims = new java.util.LinkedHashSet<>(q.dimensions());
    dims.addAll(f.dimensions());
    dims.retainAll(valid);
    return new MetricQuery(q.metric(), range, q.grain(), dims, comparison);
  }

  private SavedDashboard requireDashboard(UUID id) {
    return repository
        .findById(id)
        .orElseThrow(() -> new IllegalArgumentException("No dashboard with id " + id));
  }

  private void validate(DashboardInput input, boolean restoring) {
    if (input.title() == null || input.title().isBlank()) {
      throw new IllegalArgumentException("Dashboard title is required.");
    }
    if (input.layout() == null || !LAYOUT_GRID.equals(input.layout())) {
      throw new IllegalArgumentException("Unsupported layout: " + input.layout());
    }
    if (input.visibility() == null) {
      throw new IllegalArgumentException("Dashboard visibility is required.");
    }
    if (input.title().length() > 200
        || (input.description() != null && input.description().length() > 500)) {
      throw new IllegalArgumentException("Dashboard title or description is too long.");
    }
    if (input.widgets() == null || input.widgets().size() > 100) {
      throw new IllegalArgumentException("A dashboard supports up to 100 blocks.");
    }
    if (!restoring && input.filters() != null && input.filters().comparison() != null) {
      throw new IllegalArgumentException("Dashboard period comparisons are not supported yet.");
    }
    MetricExecutionLimits.validateWork(
        input.widgets().stream()
            .flatMap(w -> w.queries().stream())
            .map(
                q ->
                    merge(
                        q,
                        input.filters() == null ? DashboardFilters.empty() : input.filters(),
                        catalog))
            .toList());
    Set<String> ids = new java.util.HashSet<>();
    for (SavedWidget w : input.widgets()) {
      if (!ids.add(w.id())) throw new IllegalArgumentException("Block ids must be unique.");
      if (w.id() == null || w.id().isBlank()) {
        throw new IllegalArgumentException("Widget id is required.");
      }
      if (!restoring && w.queries().stream().anyMatch(q -> q.comparison() != null)) {
        throw new IllegalArgumentException("Dashboard period comparisons are not supported yet.");
      }
      widgetValidator.validate(w);
    }
  }

  private DashboardDocument toDocument(SavedDashboard d) {
    return toDocument(d, true);
  }

  private DashboardDocument toDocument(SavedDashboard d, boolean canEdit) {
    return new DashboardDocument(
        d.id(),
        DOCUMENT_SCHEMA_VERSION,
        d.title(),
        d.description(),
        d.layout(),
        d.widgets(),
        d.filters(),
        d.visibility(),
        d.pinned(),
        d.createdBy(),
        d.createdAt(),
        d.updatedAt(),
        canEdit);
  }

  private void writeRevision(SavedDashboard saved, String actorEmail) {
    revisionsRepository.save(
        SavedDashboardRevision.create(
            saved.id(),
            saved.currentRevision(),
            revisionDocument(saved),
            actorEmail,
            CLOCK.instant()));
  }

  private String revisionDocument(SavedDashboard saved) {
    List<ShareSnapshot> shareSnapshot =
        shares.findByDashboardId(saved.id()).stream()
            .map(s -> new ShareSnapshot(s.department(), s.seniority()))
            .toList();
    return serialize(new RevisionSnapshot(toDocument(saved), shareSnapshot));
  }

  private SavedDashboardRevision findRevision(UUID id, int revision) {
    return revisionsRepository.findByDashboardIdOrderByRevisionDesc(id).stream()
        .filter(r -> r.revision() == revision)
        .findFirst()
        .orElseThrow(
            () -> new IllegalArgumentException("No revision " + revision + " for dashboard " + id));
  }

  private String serialize(Object value) {
    try {
      return mapper.writeValueAsString(value);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Failed to serialize dashboard revision", e);
    }
  }

  private RevisionSnapshot readSnapshot(String json) {
    try {
      return mapper.readValue(json, RevisionSnapshot.class);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Failed to deserialize dashboard revision", e);
    }
  }

  public record DashboardInput(
      String title,
      String description,
      String layout,
      DashboardFilters filters,
      Visibility visibility,
      List<SavedWidget> widgets) {}

  public record DashboardSummary(
      UUID id,
      String title,
      String description,
      String createdBy,
      boolean pinned,
      String visibility,
      String updatedAt) {}

  public record DashboardMetric(
      MetricId id,
      String name,
      String definition,
      String unit,
      String sourceDomain,
      List<Dimension> dimensions,
      List<TimeGrain> grains,
      List<String> renderTypes,
      String deniedResource) {}

  public record DashboardRevisionSummary(int revision, String createdBy, Instant createdAt) {}

  public record DashboardSharing(Visibility visibility, List<UserRole> roles) {}

  public record DashboardDocument(
      UUID id,
      int schemaVersion,
      String title,
      String description,
      String layout,
      List<SavedWidget> widgets,
      DashboardFilters filters,
      Visibility visibility,
      boolean pinned,
      String createdBy,
      Instant createdAt,
      Instant updatedAt,
      Boolean canEdit) {}

  public record RenderedWidget(
      String widgetId,
      WidgetSpec widget,
      String deniedResource,
      TrustSummary trust,
      List<String> notices) {}

  record RevisionSnapshot(DashboardDocument document, List<ShareSnapshot> shares) {}

  record ShareSnapshot(String department, String seniority) {}
}
