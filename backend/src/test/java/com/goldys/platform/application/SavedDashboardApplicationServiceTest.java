package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.dashboard.DashboardFilters;
import com.goldys.platform.dashboard.DashboardTemplateCatalog;
import com.goldys.platform.dashboard.DashboardWidgetValidator;
import com.goldys.platform.dashboard.SavedDashboard;
import com.goldys.platform.dashboard.SavedDashboardRepository;
import com.goldys.platform.dashboard.SavedDashboardRevisionRepository;
import com.goldys.platform.dashboard.SavedDashboardShareRepository;
import com.goldys.platform.dashboard.SavedWidget;
import com.goldys.platform.dashboard.Visibility;
import com.goldys.platform.dashboard.WidgetLayout;
import com.goldys.platform.query.SavedQueryService;
import com.goldys.platform.reporting.WidgetRenderer;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class SavedDashboardApplicationServiceTest {

  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private static final LocalDate SEP_13 = LocalDate.of(2026, 9, 13);
  private static final TimeRange RANGE = new TimeRange(SEP_13, SEP_13, Calendar.CALENDAR);

  private final SavedDashboardRepository repo = mock(SavedDashboardRepository.class);
  private final MetricCatalog catalog = new MetricCatalog();
  private final WidgetRenderer renderer = new WidgetRenderer(catalog);
  private final ObjectMapper mapper =
      new ObjectMapper().registerModule(new com.fasterxml.jackson.datatype.jsr310.JavaTimeModule());
  private final com.goldys.platform.auth.PermissionService permissions =
      mock(com.goldys.platform.auth.PermissionService.class);
  private final SavedDashboardRevisionRepository revisions =
      mock(SavedDashboardRevisionRepository.class);
  private final SavedDashboardShareRepository shares = mock(SavedDashboardShareRepository.class);
  private final com.goldys.platform.semantic.catalog.MetricQueryService metricQueryService =
      mock(com.goldys.platform.semantic.catalog.MetricQueryService.class);

  private final SavedDashboardApplicationService service =
      new SavedDashboardApplicationService(
          repo,
          catalog,
          new DashboardWidgetValidator(catalog),
          renderer,
          mapper,
          permissions,
          revisions,
          shares,
          metricQueryService,
          new DashboardTemplateCatalog(VenueClock.system(ZoneId.of("Australia/Melbourne"))),
          mock(SavedQueryService.class));

  @org.junit.jupiter.api.BeforeEach
  void stubShares() {
    when(shares.findByDashboardId(any())).thenReturn(List.of());
  }

  @Test
  void createRejectsUnknownMetric() {
    MetricCatalog strict = mock(MetricCatalog.class);
    when(strict.definition(MetricId.SALES_GROSS))
        .thenThrow(new IllegalArgumentException("Unknown metric: sales.gross"));
    var strictService =
        new SavedDashboardApplicationService(
            repo,
            strict,
            new DashboardWidgetValidator(strict),
            new WidgetRenderer(strict),
            mapper,
            permissions,
            revisions,
            shares,
            metricQueryService,
            new DashboardTemplateCatalog(VenueClock.system(ZoneId.of("Australia/Melbourne"))),
            mock(SavedQueryService.class));

    var input =
        new SavedDashboardApplicationService.DashboardInput(
            "X",
            null,
            "grid",
            DashboardFilters.empty(),
            Visibility.PRIVATE,
            List.of(
                new SavedWidget(
                    "w1",
                    "time-series",
                    List.of(
                        new MetricQuery(
                            MetricId.SALES_GROSS, RANGE, TimeGrain.DAY, Set.of(), null)),
                    new WidgetLayout(6, 2))));

    assertThatThrownBy(() -> strictService.create(OWNER, "a@b.com", input))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("Unknown metric");
  }

  @Test
  void createRejectsBlankTitle() {
    assertThatThrownBy(
            () ->
                service.create(OWNER, "a@b.com", input("  ", "time-series", MetricId.SALES_GROSS)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("title");
  }

  @Test
  void createRejectsUnsupportedLayout() {
    assertThatThrownBy(
            () ->
                service.create(
                    OWNER,
                    "a@b.com",
                    new SavedDashboardApplicationService.DashboardInput(
                        "X",
                        null,
                        "masonry",
                        DashboardFilters.empty(),
                        Visibility.PRIVATE,
                        List.of())))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("layout");
  }

  @Test
  void createRejectsUnknownRenderType() {
    assertThatThrownBy(
            () -> service.create(OWNER, "a@b.com", input("X", "pie-chart", MetricId.SALES_GROSS)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("render type");
  }

  @Test
  void createRejectsRankedListRenderTypeForTimeSeriesMetric() {
    assertThatThrownBy(
            () -> service.create(OWNER, "a@b.com", input("X", "ranked-list", MetricId.SALES_GROSS)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("ranked-list");
  }

  @Test
  void createRejectsRankedMetricInCompositeWidget() {
    var widget =
        new SavedWidget(
            "w1",
            "time-series",
            List.of(query(MetricId.PRODUCT_TOP_SELLERS), query(MetricId.SALES_GROSS)),
            new WidgetLayout(6, 2));
    var input =
        new SavedDashboardApplicationService.DashboardInput(
            "X", null, "grid", DashboardFilters.empty(), Visibility.PRIVATE, List.of(widget));

    assertThatThrownBy(() -> service.create(OWNER, "a@b.com", input))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void createRejectsTooManyQueries() {
    var widget =
        new SavedWidget(
            "w1",
            "table",
            List.of(
                query(MetricId.SALES_GROSS),
                query(MetricId.SALES_NET),
                query(MetricId.SALES_GST),
                query(MetricId.LABOUR_COST),
                query(MetricId.LABOUR_HOURS_VARIANCE)),
            new WidgetLayout(12, 2));
    var input =
        new SavedDashboardApplicationService.DashboardInput(
            "X", null, "grid", DashboardFilters.empty(), Visibility.PRIVATE, List.of(widget));

    assertThatThrownBy(() -> service.create(OWNER, "a@b.com", input))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("between 1 and 4");
  }

  @Test
  void createRejectsNoQueries() {
    var widget = new SavedWidget("w1", "table", List.of(), new WidgetLayout(12, 2));
    var input =
        new SavedDashboardApplicationService.DashboardInput(
            "X", null, "grid", DashboardFilters.empty(), Visibility.PRIVATE, List.of(widget));

    assertThatThrownBy(() -> service.create(OWNER, "a@b.com", input))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("between 1 and 4");
  }

  @Test
  void createPersistsAndReturnsVersionTwoDocument() {
    when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var doc = service.create(OWNER, "a@b.com", input("Sales", "time-series", MetricId.SALES_GROSS));

    assertThat(doc.schemaVersion()).isEqualTo(2);
    assertThat(doc.title()).isEqualTo("Sales");
    assertThat(doc.layout()).isEqualTo("grid");
    assertThat(doc.visibility()).isEqualTo(Visibility.PRIVATE);
    assertThat(doc.pinned()).isFalse();
    assertThat(doc.widgets()).hasSize(1);
    verify(repo).save(any(SavedDashboard.class));
  }

  @Test
  void instantiateCopiesTemplateIntoPrivateDashboard() {
    when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

    var doc = service.instantiate(OWNER, "a@b.com", "daily");

    assertThat(doc.visibility()).isEqualTo(Visibility.PRIVATE);
    assertThat(doc.title()).isEqualTo("Daily Management");
    assertThat(doc.layout()).isEqualTo("grid");
    assertThat(doc.widgets()).hasSize(3);
    assertThat(doc.createdBy()).isEqualTo("a@b.com");
  }

  @Test
  void getReturnsTheStoredDocument() {
    SavedDashboard saved =
        SavedDashboard.create(
            "Sales",
            null,
            "grid",
            List.of(
                new SavedWidget(
                    "w1",
                    "time-series",
                    List.of(query(MetricId.SALES_GROSS)),
                    new WidgetLayout(6, 2))),
            DashboardFilters.empty(),
            Visibility.PRIVATE,
            "a@b.com",
            java.time.Instant.EPOCH);
    when(repo.findById(saved.id())).thenReturn(java.util.Optional.of(saved));

    var doc = service.get(OWNER, "a@b.com", saved.id());

    assertThat(doc.title()).isEqualTo("Sales");
    assertThat(doc.schemaVersion()).isEqualTo(2);
  }

  @Test
  void listReturnsEnrichedSummaryFields() {
    SavedDashboard saved =
        SavedDashboard.create(
            "Sales",
            "Daily sales dashboard",
            "grid",
            List.of(),
            DashboardFilters.empty(),
            Visibility.ORG_WIDE,
            "owner@example.com",
            java.time.Instant.EPOCH);
    saved.setPinned(true);
    when(repo.findAllByOrderByUpdatedAtDesc()).thenReturn(List.of(saved));

    var summary = service.list(OWNER, "owner@example.com").get(0);

    assertThat(summary.id()).isEqualTo(saved.id());
    assertThat(summary.title()).isEqualTo("Sales");
    assertThat(summary.description()).isEqualTo("Daily sales dashboard");
    assertThat(summary.createdBy()).isEqualTo("owner@example.com");
    assertThat(summary.pinned()).isTrue();
    assertThat(summary.visibility()).isEqualTo("ORG_WIDE");
    assertThat(summary.updatedAt()).isEqualTo(java.time.Instant.EPOCH.toString());
  }

  @Test
  void rejectsStockSummariesAndRendersLegacyDocumentsExplicitlyUnavailable() {
    for (String type : List.of("stat", "table")) {
      assertThatThrownBy(
              () ->
                  service.create(
                      OWNER, "a@b.com", input("Stock", type, MetricId.INVENTORY_STOCK_ON_HAND)))
          .isInstanceOf(IllegalArgumentException.class)
          .hasMessageContaining("no supported TOTAL");
      SavedDashboard saved =
          SavedDashboard.create(
              "Stock",
              null,
              "grid",
              List.of(
                  new SavedWidget(
                      "stock",
                      type,
                      List.of(
                          new MetricQuery(
                              MetricId.INVENTORY_STOCK_ON_HAND,
                              new TimeRange(SEP_13, SEP_13.plusDays(1), Calendar.CALENDAR),
                              TimeGrain.DAY,
                              Set.of(),
                              null)),
                      new WidgetLayout(6, 2))),
              DashboardFilters.empty(),
              Visibility.PRIVATE,
              "a@b.com",
              java.time.Instant.EPOCH);
      when(repo.findById(saved.id())).thenReturn(java.util.Optional.of(saved));
      var result = service.render(OWNER, "a@b.com", saved.id()).getFirst();
      assertThat(result.widget()).isNull();
      assertThat(result.notices())
          .anyMatch(n -> n.contains("Summary unavailable") && n.contains("no supported TOTAL"));
    }
    org.mockito.Mockito.verifyNoInteractions(metricQueryService);
  }

  @Test
  void legacyOversizedDashboardIsUnavailableBeforeAnyMetricRead() {
    SavedDashboard saved =
        SavedDashboard.create(
            "Sales",
            null,
            "grid",
            List.of(
                new SavedWidget(
                    "sales",
                    "time-series",
                    List.of(
                        new MetricQuery(
                            MetricId.SALES_GROSS,
                            new TimeRange(
                                LocalDate.of(1, 1, 1),
                                LocalDate.of(9999, 12, 31),
                                Calendar.CALENDAR),
                            TimeGrain.DAY,
                            Set.of(),
                            null)),
                    new WidgetLayout(6, 2))),
            DashboardFilters.empty(),
            Visibility.PRIVATE,
            "a@b.com",
            java.time.Instant.EPOCH);
    when(repo.findById(saved.id())).thenReturn(java.util.Optional.of(saved));
    var result = service.render(OWNER, "a@b.com", saved.id()).getFirst();
    assertThat(result.widget()).isNull();
    assertThat(result.notices()).anyMatch(n -> n.contains("Dashboard unavailable"));
    org.mockito.Mockito.verifyNoInteractions(metricQueryService);
  }

  @Test
  void summaryWidgetRequestsPeriodRatioAndPreservesQualifications() {
    SavedDashboard saved =
        SavedDashboard.create(
            "Labour",
            null,
            "grid",
            List.of(
                new SavedWidget(
                    "w1",
                    "stat",
                    List.of(query(MetricId.LABOUR_FOH_PERCENT)),
                    new WidgetLayout(6, 2))),
            DashboardFilters.empty(),
            Visibility.PRIVATE,
            "a@b.com",
            java.time.Instant.EPOCH);
    when(repo.findById(saved.id())).thenReturn(java.util.Optional.of(saved));
    when(metricQueryService.query(any()))
        .thenAnswer(
            inv -> {
              MetricQuery q = inv.getArgument(0);
              assertThat(q.grain()).isEqualTo(TimeGrain.TOTAL);
              return new com.goldys.platform.semantic.catalog.TimeSeriesResult(
                  q.metric(),
                  List.of(
                      new com.goldys.platform.semantic.catalog.MetricSeries(
                          null,
                          List.of(
                              new com.goldys.platform.semantic.catalog.MetricPoint(SEP_13, null)))),
                  List.of("Incomplete: sales input missing"),
                  new com.goldys.platform.semantic.catalog.MetricProvenance(
                      q.metric(), "2", RANGE, q.grain(), "test", null, List.of(), "1"));
            });
    var result = service.render(OWNER, "a@b.com", saved.id()).getFirst();
    assertThat(result.notices()).contains("Incomplete: sales input missing");
  }

  @Test
  void rejectsNewComparisonsAndExplainsLegacySavedComparisons() {
    for (var comparison : com.goldys.platform.semantic.catalog.Comparison.values()) {
      var filters = new DashboardFilters(RANGE, comparison, Set.of());
      var input =
          new SavedDashboardApplicationService.DashboardInput(
              "Sales",
              null,
              "grid",
              filters,
              Visibility.PRIVATE,
              List.of(
                  new SavedWidget(
                      "w1",
                      "time-series",
                      List.of(query(MetricId.SALES_GROSS)),
                      new WidgetLayout(6, 2))));
      assertThatThrownBy(() -> service.create(OWNER, "a@b.com", input))
          .isInstanceOf(IllegalArgumentException.class)
          .hasMessageContaining("comparisons are not supported");
      var saved =
          SavedDashboard.create(
              "Sales",
              null,
              "grid",
              input.widgets(),
              filters,
              Visibility.PRIVATE,
              "a@b.com",
              java.time.Instant.EPOCH);
      when(repo.findById(saved.id())).thenReturn(java.util.Optional.of(saved));
      var rendered = service.render(OWNER, "a@b.com", saved.id()).getFirst();
      assertThat(rendered.widget()).isNull();
      assertThat(rendered.notices()).anyMatch(n -> n.contains("comparisons are not supported"));
    }
    org.mockito.Mockito.verifyNoInteractions(metricQueryService);
  }

  @Test
  void rejectsWidgetComparisonAndPreservesPermissionDenialForLegacyWidget() {
    var comparisonQuery =
        new MetricQuery(
            MetricId.SALES_GROSS,
            RANGE,
            TimeGrain.DAY,
            Set.of(),
            com.goldys.platform.semantic.catalog.Comparison.PREVIOUS_WEEK);
    var widgets =
        List.of(
            new SavedWidget("w1", "time-series", List.of(comparisonQuery), new WidgetLayout(6, 2)));
    var input =
        new SavedDashboardApplicationService.DashboardInput(
            "Sales", null, "grid", DashboardFilters.empty(), Visibility.PRIVATE, widgets);
    assertThatThrownBy(() -> service.create(OWNER, "a@b.com", input))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("comparisons are not supported");
    var saved =
        SavedDashboard.create(
            "Sales",
            null,
            "grid",
            widgets,
            DashboardFilters.empty(),
            Visibility.PRIVATE,
            "a@b.com",
            java.time.Instant.EPOCH);
    when(repo.findById(saved.id())).thenReturn(java.util.Optional.of(saved));
    org.mockito.Mockito.doThrow(new com.goldys.platform.auth.AccessDeniedException("denied"))
        .when(permissions)
        .require(
            OWNER,
            new com.goldys.platform.auth.ResourceKey("reconciliation.sales"),
            com.goldys.platform.auth.PermissionAction.READ);
    var rendered = service.render(OWNER, "a@b.com", saved.id()).getFirst();
    assertThat(rendered.deniedResource()).isEqualTo("reconciliation.sales");
    assertThat(rendered.notices()).contains("Not permitted: reconciliation.sales");
    org.mockito.Mockito.verifyNoInteractions(metricQueryService);
  }

  private static MetricQuery query(MetricId id) {
    return new MetricQuery(id, RANGE, TimeGrain.DAY, Set.of(), null);
  }

  private static SavedDashboardApplicationService.DashboardInput input(
      String title, String renderType, MetricId id) {
    return new SavedDashboardApplicationService.DashboardInput(
        title,
        null,
        "grid",
        DashboardFilters.empty(),
        Visibility.PRIVATE,
        List.of(new SavedWidget("w1", renderType, List.of(query(id)), new WidgetLayout(6, 2))));
  }

  @Test
  void metricsListsWholeCatalogueAndKeepsDeniedMetricsVisible() {
    var labour = new com.goldys.platform.auth.ResourceKey("labour.hours");
    when(permissions.isAllowed(any(), any(), any())).thenReturn(true);
    when(permissions.isAllowed(OWNER, labour, com.goldys.platform.auth.PermissionAction.READ))
        .thenReturn(false);

    var metrics = service.metrics(OWNER);

    assertThat(metrics).hasSize(catalog.ids().size());
    var byId =
        metrics.stream()
            .collect(
                java.util.stream.Collectors.toMap(
                    SavedDashboardApplicationService.DashboardMetric::id, m -> m));
    assertThat(byId.get(MetricId.LABOUR_ACTUAL_HOURS).deniedResource()).isEqualTo("labour.hours");
    assertThat(byId.get(MetricId.LABOUR_HOURS_PER_COVER).deniedResource())
        .isEqualTo("labour.hours");
    assertThat(byId.get(MetricId.SALES_GROSS).deniedResource()).isNull();
    assertThat(byId.get(MetricId.PRODUCT_TOP_SELLERS).renderTypes()).containsExactly("ranked-list");
    assertThat(byId.get(MetricId.SALES_GROSS).renderTypes())
        .containsExactly("stat", "time-series", "bar-chart", "table");
    verify(permissions)
        .require(
            OWNER,
            new com.goldys.platform.auth.ResourceKey("dashboards"),
            com.goldys.platform.auth.PermissionAction.READ);
  }
}
