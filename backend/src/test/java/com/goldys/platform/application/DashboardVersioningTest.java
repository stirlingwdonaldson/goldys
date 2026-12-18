package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.dashboard.DashboardFilters;
import com.goldys.platform.dashboard.SavedDashboard;
import com.goldys.platform.dashboard.SavedDashboardRepository;
import com.goldys.platform.dashboard.SavedWidget;
import com.goldys.platform.dashboard.Visibility;
import com.goldys.platform.dashboard.WidgetLayout;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.Comparison;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class DashboardVersioningTest {

  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private static final TimeRange QUERY_RANGE =
      new TimeRange(LocalDate.of(2026, 9, 13), LocalDate.of(2026, 9, 13), Calendar.CALENDAR);
  private static final TimeRange FILTER_RANGE =
      new TimeRange(LocalDate.of(2026, 9, 1), LocalDate.of(2026, 9, 7), Calendar.CALENDAR);

  @Autowired SavedDashboardApplicationService service;
  @Autowired SavedDashboardRepository repository;
  @Autowired JdbcTemplate jdbc;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table saved_dashboard_revision, saved_dashboard_share, saved_dashboard");
  }

  @Test
  void textBlocksRoundTripAndRestoreWithoutRunningQueries() {
    var heading =
        new SavedWidget(
            "heading", "heading", List.of(), new WidgetLayout(12, 1), null, "Weekly review");
    var note =
        new SavedWidget(
            "note",
            "text",
            List.of(),
            new WidgetLayout(12, 1),
            null,
            "Purchases are not consumed cost. <script>plain text</script>");
    var input =
        new SavedDashboardApplicationService.DashboardInput(
            "Review",
            null,
            "grid",
            DashboardFilters.empty(),
            Visibility.PRIVATE,
            List.of(heading, note));
    var created = service.create(OWNER, "a@b.com", input);
    assertThat(service.get(OWNER, "a@b.com", created.id()).widgets())
        .containsExactly(heading, note);
    assertThat(service.render(OWNER, "a@b.com", created.id())).isEmpty();
    service.update(OWNER, "a@b.com", created.id(), inputWithTitle("Changed"));
    assertThat(service.restore(OWNER, "a@b.com", created.id(), 1).widgets())
        .containsExactly(heading, note);
  }

  @Test
  void autosavesFoldIntoTheSameEditorsOpenRevision() {
    var d = service.create(OWNER, "a@b.com", inputWithTitle("original"));
    service.update(OWNER, "a@b.com", d.id(), inputWithTitle("explicit"));

    service.update(OWNER, "a@b.com", d.id(), inputWithTitle("typing"), true);
    var latest = service.update(OWNER, "a@b.com", d.id(), inputWithTitle("typed"), true);

    assertThat(latest.title()).isEqualTo("typed");
    assertThat(service.revisions(OWNER, "a@b.com", d.id())).hasSize(2);
    assertThat(service.restore(OWNER, "a@b.com", d.id(), 2).title()).isEqualTo("typed");

    service.update(OWNER, "other@b.com", d.id(), inputWithTitle("someone else"), true);
    assertThat(service.revisions(OWNER, "a@b.com", d.id())).hasSize(4);
  }

  @Test
  void autosaveNeverOverwritesTheCreationRevision() {
    var d = service.create(OWNER, "a@b.com", inputWithTitle("original"));

    service.update(OWNER, "a@b.com", d.id(), inputWithTitle("typed"), true);

    assertThat(service.revisions(OWNER, "a@b.com", d.id())).hasSize(2);
    assertThat(service.restore(OWNER, "a@b.com", d.id(), 1).title()).isEqualTo("original");
  }

  @Test
  void restoreWritesANewRevisionAndRoundTripsLocalDate() {
    var input = inputWithTitle("original");

    var d = service.create(OWNER, "a@b.com", input);

    SavedDashboard reread = repository.findById(d.id()).orElseThrow();
    assertThat(reread.widgets()).isEqualTo(input.widgets());
    assertThat(reread.filters()).isEqualTo(input.filters());

    service.update(OWNER, "a@b.com", d.id(), inputWithTitle("v2"));
    service.update(OWNER, "a@b.com", d.id(), inputWithTitle("v3"));

    var doc = service.restore(OWNER, "a@b.com", d.id(), 1);

    assertThat(doc.title()).isEqualTo("original");
    assertThat(doc.widgets()).isEqualTo(input.widgets());
    assertThat(doc.filters()).isEqualTo(input.filters());
    assertThat(service.revisions(OWNER, "a@b.com", d.id())).hasSize(4);
  }

  @Test
  void restoreReproducesShareRoles() {
    var boh = new UserRole(new DepartmentCode("BOH"), new SeniorityCode("MANAGER"));
    var foh = new UserRole(new DepartmentCode("FOH"), new SeniorityCode("STAFF"));

    var d = service.create(OWNER, "a@b.com", inputWithTitle("v1", Visibility.SHARED));
    service.setSharing(OWNER, "a@b.com", d.id(), Visibility.SHARED, List.of(boh));
    service.update(OWNER, "a@b.com", d.id(), inputWithTitle("v2", Visibility.SHARED));
    service.setSharing(OWNER, "a@b.com", d.id(), Visibility.SHARED, List.of(foh));

    service.restore(OWNER, "a@b.com", d.id(), 2);

    var sharing = service.sharing(OWNER, "a@b.com", d.id());
    assertThat(sharing.visibility()).isEqualTo(Visibility.SHARED);
    assertThat(sharing.roles()).containsExactly(boh);
  }

  @Test
  void restoresLegacyComparisonConfigurationWithVisibleUnsupportedOutcome() {
    var d = service.create(OWNER, "a@b.com", inputWithTitle("Legacy"));
    jdbc.update(
        "update saved_dashboard_revision set document = jsonb_set(document, '{document,filters,comparison}', '\"PREVIOUS_WEEK\"'::jsonb) where dashboard_id = ?",
        d.id());
    var restored = service.restore(OWNER, "a@b.com", d.id(), 1);
    assertThat(restored.filters().comparison()).isEqualTo(Comparison.PREVIOUS_WEEK);
    var rendered = service.render(OWNER, "a@b.com", d.id()).getFirst();
    assertThat(rendered.widget()).isNull();
    assertThat(rendered.notices()).anyMatch(n -> n.contains("comparisons are not supported"));
  }

  @Test
  void repairedLegacyWidgetComparisonSavesAndRendersThroughAuthorizedExecution() {
    var d = service.create(OWNER, "a@b.com", inputWithTitle("Legacy widget"));
    jdbc.update(
        "update saved_dashboard_revision set document = jsonb_set(document, '{document,widgets,0,queries,0,comparison}', '\"PREVIOUS_WEEK\"'::jsonb) where dashboard_id = ?",
        d.id());
    var legacy = service.restore(OWNER, "a@b.com", d.id(), 1);
    assertThat(legacy.widgets().getFirst().queries().getFirst().comparison())
        .isEqualTo(Comparison.PREVIOUS_WEEK);
    var repaired =
        legacy.widgets().stream()
            .map(
                w ->
                    new SavedWidget(
                        w.id(),
                        w.renderType(),
                        w.queries().stream()
                            .map(
                                q ->
                                    new MetricQuery(
                                        q.metric(), q.range(), q.grain(), q.dimensions(), null))
                            .toList(),
                        w.layout()))
            .toList();
    service.update(
        OWNER,
        "a@b.com",
        d.id(),
        new SavedDashboardApplicationService.DashboardInput(
            legacy.title(),
            legacy.description(),
            legacy.layout(),
            legacy.filters(),
            legacy.visibility(),
            repaired));
    var rendered = service.render(OWNER, "a@b.com", d.id()).getFirst();
    assertThat(rendered.deniedResource()).isNull();
    assertThat(rendered.widget()).isNotNull();
    assertThat(rendered.notices()).noneMatch(n -> n.contains("comparisons are not supported"));
  }

  private static SavedDashboardApplicationService.DashboardInput inputWithTitle(String title) {
    return inputWithTitle(title, Visibility.PRIVATE);
  }

  private static SavedDashboardApplicationService.DashboardInput inputWithTitle(
      String title, Visibility visibility) {
    return new SavedDashboardApplicationService.DashboardInput(
        title,
        "daily sales",
        "grid",
        new DashboardFilters(FILTER_RANGE, null, Set.of()),
        visibility,
        List.of(
            new SavedWidget(
                "w1",
                "time-series",
                List.of(
                    new MetricQuery(
                        MetricId.SALES_GROSS, QUERY_RANGE, TimeGrain.DAY, Set.of(), null)),
                new WidgetLayout(6, 2))));
  }
}
