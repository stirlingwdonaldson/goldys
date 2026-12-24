package com.goldys.platform.forecasting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.semantic.BookingPickupPoint;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricPoint;
import com.goldys.platform.semantic.catalog.MetricProvenance;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricSeries;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.core.task.TaskExecutor;

class ForecastServiceTest {

  private static final Instant NOW = Instant.parse("2026-10-12T00:00:00Z");
  private static final LocalDate TODAY = LocalDate.of(2026, 10, 12);
  private static final LocalDate SEP_01 = LocalDate.of(2026, 9, 1);
  private static final String EMAIL = "owner@example.com";

  private final Map<UUID, ForecastRun> store = new HashMap<>();
  private final ForecastRunRepository runs = mock(ForecastRunRepository.class);
  private final MetricQueryService queries = mock(MetricQueryService.class);
  private final MetricCatalog catalog = new MetricCatalog();
  private final ForecastModelClient client = mock(ForecastModelClient.class);
  private final TaskExecutor executor = task -> {};
  private final ForecastService service =
      new ForecastService(
          runs,
          queries,
          catalog,
          client,
          (from, to, maxLead) -> List.of(),
          executor,
          new TimesFmProperties(true, "http://localhost:8001"),
          Clock.fixed(NOW, ZoneOffset.UTC));

  @BeforeEach
  void setUp() {
    store.clear();
    when(runs.save(any()))
        .thenAnswer(
            inv -> {
              ForecastRun run = inv.getArgument(0);
              store.put(run.id(), run);
              return run;
            });
    when(runs.findById(any()))
        .thenAnswer(inv -> Optional.ofNullable(store.get(inv.getArgument(0))));
    when(runs.findByStatus(any()))
        .thenAnswer(
            inv -> store.values().stream().filter(r -> r.status() == inv.getArgument(0)).toList());
  }

  @Test
  void submitPersistsQueuedWithHistoryToYesterday() {
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 20, SEP_01));

    ForecastRun run = service.submit("sales.net", List.of(), SEP_01, 7, EMAIL);

    assertThat(run.status()).isEqualTo(ForecastRunStatus.QUEUED);
    assertThat(run.historyTo()).isEqualTo(TODAY.minusDays(1));
    assertThat(run.historyFrom()).isEqualTo(SEP_01);
    assertThat(run.horizonDays()).isEqualTo(7);
    assertThat(run.targetMetric()).isEqualTo("sales.net");
    assertThat(run.createdBy()).isEqualTo(EMAIL);
    assertThat(store).containsKey(run.id());
  }

  @Test
  void horizonValidated() {
    assertThatThrownBy(() -> service.submit("sales.net", List.of(), SEP_01, 0, EMAIL))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> service.submit("sales.net", List.of(), SEP_01, 91, EMAIL))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void submitRejectsNullTargetAndHistoryFrom() {
    assertThatThrownBy(() -> service.submit(null, List.of(), SEP_01, 7, EMAIL))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("targetMetric");
    assertThatThrownBy(() -> service.submit("sales.net", List.of(), null, 7, EMAIL))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("historyFrom");
  }

  @Test
  void submitRejectsInsufficientHistory() {
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 3, SEP_01));

    assertThatThrownBy(() -> service.submit("sales.net", List.of(), SEP_01, 7, EMAIL))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("insufficient history");
  }

  @Test
  void submitRejectsRankedList() {
    assertThatThrownBy(() -> service.submit("product.top_sellers", List.of(), SEP_01, 7, EMAIL))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void submitRejectsHistoryStartingAfterYesterday() {
    assertThatThrownBy(() -> service.submit("sales.net", List.of(), TODAY, 7, EMAIL))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void executeMarksSucceeded() {
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 20, SEP_01));
    when(client.forecast(any()))
        .thenReturn(
            new ForecastModelResponse(
                List.of(
                    new ForecastModelResponse.Day(
                        TODAY.plusDays(1),
                        new BigDecimal("10.5"),
                        new BigDecimal("10.1"),
                        new BigDecimal("10.9"),
                        new BigDecimal("5.0"),
                        new BigDecimal("5.5"),
                        new BigDecimal("10.0"),
                        new BigDecimal("50"),
                        1,
                        "Grand Final Friday",
                        1,
                        0,
                        0,
                        1,
                        new BigDecimal("21.4"),
                        new BigDecimal("0.0"),
                        "open-meteo"),
                    new ForecastModelResponse.Day(
                        TODAY.plusDays(2),
                        new BigDecimal("11.5"),
                        new BigDecimal("11.1"),
                        new BigDecimal("11.9"),
                        null,
                        null,
                        null,
                        new BigDecimal("60"),
                        0,
                        null,
                        0,
                        0,
                        0,
                        0,
                        null,
                        null,
                        null)),
                List.of(),
                null));

    ForecastRun run = service.submit("sales.net", List.of(), SEP_01, 7, EMAIL);
    service.execute(run.id());

    assertThat(run.status()).isEqualTo(ForecastRunStatus.SUCCEEDED);
    assertThat(run.modelVersion()).isEqualTo("timesfm-3.0-r2");
    assertThat(run.diagnostics()).isNull();
    assertThat(run.series()).hasSize(2);

    ForecastDay first = run.series().get(0);
    assertThat(first.date()).isEqualTo(TODAY.plusDays(1));
    assertThat(first.quantiles())
        .containsEntry("0.1", new BigDecimal("10.02"))
        .containsEntry("0.5", new BigDecimal("10.5"))
        .containsEntry("0.9", new BigDecimal("10.98"));
    assertThat(first.food()).isEqualByComparingTo("5.0");
    assertThat(first.bev()).isEqualByComparingTo("5.5");
    assertThat(first.baseline()).isEqualByComparingTo("10.0");
    assertThat(first.bookedCovers()).isEqualByComparingTo("50");
    assertThat(first.publicHoliday()).isTrue();
    assertThat(first.publicHolidayName()).isEqualTo("Grand Final Friday");
    assertThat(first.publicHolidayEve()).isTrue();
    assertThat(first.dayAfterPublicHoliday()).isFalse();
    assertThat(first.schoolHoliday()).isFalse();
    assertThat(first.uniInSession()).isTrue();
    assertThat(first.serviceTempMaxC()).isEqualByComparingTo("21.4");
    assertThat(first.weatherSource()).isEqualTo("open-meteo");

    ForecastDay second = run.series().get(1);
    assertThat(second.publicHoliday()).isFalse();
    assertThat(second.publicHolidayName()).isNull();
    assertThat(second.food()).isNull();
    assertThat(second.bookedCovers()).isEqualByComparingTo("60");

    ArgumentCaptor<ForecastModelRequest> request =
        ArgumentCaptor.forClass(ForecastModelRequest.class);
    verify(client).forecast(request.capture());
    assertThat(request.getValue().quantiles()).containsExactly("0.1", "0.5", "0.9");
    assertThat(request.getValue().horizon()).isEqualTo(7);
    assertThat(request.getValue().dates())
        .hasSameSizeAs(request.getValue().net())
        .hasSameSizeAs(request.getValue().bookedCovers());
  }

  @Test
  void executeCorrectsHalfwayTowardRecentActualsAndKeepsModelMedian() {
    when(queries.query(any()))
        .thenAnswer(
            inv -> {
              com.goldys.platform.semantic.catalog.MetricQuery q = inv.getArgument(0);
              List<MetricPoint> points = new ArrayList<>();
              for (LocalDate d = q.range().from(); !d.isAfter(q.range().to()); d = d.plusDays(1)) {
                points.add(new MetricPoint(d, new BigDecimal("1200")));
              }
              return new TimeSeriesResult(
                  q.metric(),
                  List.of(new MetricSeries(null, points)),
                  List.of(),
                  new MetricProvenance(
                      q.metric(), "1", q.range(), TimeGrain.DAY, "t", NOW, List.of(), "1"));
            });
    List<ForecastOutcome> prior = new ArrayList<>();
    for (int i = 9; i <= 40; i++) prior.add(pastRun(TODAY.minusDays(i), "timesfm-3.0-r2", "1000"));
    for (int i = 9; i <= 40; i++) prior.add(pastRun(TODAY.minusDays(i), "timesfm-3.0", "9000"));
    when(runs.latestOutcomes(any(), any())).thenReturn(prior);
    when(client.forecast(any()))
        .thenReturn(
            new ForecastModelResponse(
                List.of(
                    new ForecastModelResponse.Day(
                        TODAY.plusDays(1),
                        new BigDecimal("10.5"),
                        new BigDecimal("10.1"),
                        new BigDecimal("10.9"),
                        null,
                        null,
                        null,
                        null,
                        0,
                        null,
                        0,
                        0,
                        0,
                        0,
                        null,
                        null,
                        null)),
                List.of(),
                null));

    ForecastRun run = service.submit("sales.net", List.of(), SEP_01, 7, EMAIL);
    service.execute(run.id());

    ForecastDay day = run.series().getFirst();
    assertThat(day.quantiles().get("0.5")).isEqualByComparingTo("12.08");
    assertThat(day.quantiles().get("0.1")).isEqualByComparingTo("11.528");
    assertThat(day.modelMedian()).isEqualByComparingTo("10.5");
    assertThat(run.runtimeWarnings()).anyMatch(w -> w.contains("next 7 days x1.150"));
  }

  private static ForecastOutcome pastRun(LocalDate historyTo, String version, String median) {
    List<ForecastDay> days = new ArrayList<>();
    for (int d = 1; d <= 7; d++)
      days.add(new ForecastDay(historyTo.plusDays(d), Map.of("0.5", new BigDecimal(median))));
    return new ForecastOutcome(historyTo, version, days);
  }

  @Test
  void sendsLongSalesAndBookingHistoryAndKeepsTheTrialForecastUncorrected() {
    LocalDate yesterday = TODAY.minusDays(1);
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 20, SEP_01));
    var trial = new TrialForecast(new BigDecimal("20"), new BigDecimal("15"), new BigDecimal("26"));
    when(client.forecast(any()))
        .thenReturn(
            new ForecastModelResponse(
                List.of(
                    new ForecastModelResponse.Day(
                        TODAY, null, null, null, null, null, null, null, 0, null, 0, 0, 0, 0, null,
                        null, null, null, trial)),
                List.of(),
                null));
    ForecastService withBookings =
        new ForecastService(
            runs,
            queries,
            catalog,
            client,
            (from, to, maxLead) ->
                List.of(
                    new BookingPickupPoint(yesterday, 0, 80), new BookingPickupPoint(to, 14, 12)),
            executor,
            new TimesFmProperties(true, "http://localhost:8001"),
            Clock.fixed(NOW, ZoneOffset.UTC));

    ForecastRun run = withBookings.submit("sales.net", List.of(), SEP_01, 7, EMAIL);
    withBookings.execute(run.id());

    SalesHistory history = run.inputSnapshot().request().history();
    assertThat(history.start().plusDays(history.net().size() - 1)).isEqualTo(yesterday);
    assertThat(history.net().getLast()).isNull();
    assertThat(history.bookedByLead()).hasSize(history.net().size() + 14);
    assertThat(history.bookedByLead().get(history.net().size() - 1).getFirst()).isEqualTo(80);
    assertThat(history.bookedByLead().getLast().getLast()).isEqualTo(12);
    assertThat(run.series().getFirst().trial()).isEqualTo(trial);
  }

  @Test
  void executeMarksFailedOnClientError() {
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 20, SEP_01));
    when(client.forecast(any()))
        .thenThrow(new ForecastModelException("forecasting service returned HTTP 500"));

    ForecastRun run = service.submit("sales.net", List.of(), SEP_01, 7, EMAIL);
    service.execute(run.id());

    assertThat(run.status()).isEqualTo(ForecastRunStatus.FAILED);
    assertThat(run.errorMessage()).isEqualTo("forecasting service returned HTTP 500");
    assertThat(run.series()).isEmpty();
  }

  @Test
  void failInterruptedRunsMarksRunningFailed() {
    ForecastRun run =
        ForecastRun.create(
            "sales.net", List.of(), SEP_01, LocalDate.of(2026, 10, 11), 7, EMAIL, NOW);
    run.markRunning();
    store.put(run.id(), run);

    service.failInterruptedRuns();

    assertThat(run.status()).isEqualTo(ForecastRunStatus.FAILED);
    assertThat(run.errorMessage()).isEqualTo("service restarted before completion");
  }

  @Test
  void rejectedDispatchLeavesTerminalFailure() {
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 20, SEP_01));
    ForecastService rejecting =
        new ForecastService(
            runs,
            queries,
            catalog,
            client,
            (from, to, maxLead) -> List.of(),
            task -> {
              throw new java.util.concurrent.RejectedExecutionException("private detail");
            },
            new TimesFmProperties(true, "http://localhost:8001"),
            Clock.fixed(NOW, ZoneOffset.UTC));
    ForecastRun run = rejecting.submit("sales.net", List.of(), SEP_01, 7, EMAIL);
    assertThat(store.get(run.id()).status()).isEqualTo(ForecastRunStatus.FAILED);
    assertThat(run.errorMessage()).isEqualTo("Forecast dispatch rejected; create a new forecast");
    service.execute(run.id());
    org.mockito.Mockito.verifyNoInteractions(client);
  }

  @Test
  void restartFailsQueuedAndRunningButPreservesTerminalRuns() {
    ForecastRun queued = ForecastRun.create("sales.net", List.of(), SEP_01, TODAY, 7, EMAIL, NOW);
    ForecastRun running = ForecastRun.create("sales.net", List.of(), SEP_01, TODAY, 7, EMAIL, NOW);
    running.markRunning();
    ForecastRun succeeded =
        ForecastRun.create("sales.net", List.of(), SEP_01, TODAY, 7, EMAIL, NOW);
    succeeded.markSucceeded(List.of(), "test-model", 1);
    ForecastRun failed = ForecastRun.create("sales.net", List.of(), SEP_01, TODAY, 7, EMAIL, NOW);
    failed.markFailed("original failure");
    for (ForecastRun run : List.of(queued, running, succeeded, failed)) runs.save(run);
    service.failInterruptedRuns();
    assertThat(queued.errorMessage()).isEqualTo("service restarted before completion");
    assertThat(running.errorMessage()).isEqualTo("service restarted before completion");
    assertThat(succeeded.status()).isEqualTo(ForecastRunStatus.SUCCEEDED);
    assertThat(failed.errorMessage()).isEqualTo("original failure");
  }

  @Test
  void completedRunIsNotExecutedAgainAndKeepsRuntimeWarnings() {
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 20, SEP_01));
    when(client.forecast(any()))
        .thenReturn(
            new ForecastModelResponse(List.of(), List.of("Weather unavailable"), "reported-model"));
    ForecastRun run = service.submit("sales.net", List.of(), SEP_01, 7, EMAIL);
    service.execute(run.id());
    service.execute(run.id());
    verify(client, org.mockito.Mockito.times(1)).forecast(any());
    assertThat(run.status()).isEqualTo(ForecastRunStatus.SUCCEEDED);
    assertThat(run.diagnostics()).isNull();
    assertThat(run.runtimeWarnings()).containsExactly("Weather unavailable");
    assertThat(run.modelVersion()).isEqualTo("reported-model");
  }

  @Test
  void simultaneousExecutionDoesNotCallModelTwice() throws Exception {
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 20, SEP_01));
    var entered = new java.util.concurrent.CountDownLatch(1);
    var release = new java.util.concurrent.CountDownLatch(1);
    when(client.forecast(any()))
        .thenAnswer(
            inv -> {
              entered.countDown();
              if (!release.await(5, java.util.concurrent.TimeUnit.SECONDS))
                throw new AssertionError("timeout");
              return new ForecastModelResponse(List.of(), List.of(), null);
            });
    ForecastRun run = service.submit("sales.net", List.of(), SEP_01, 7, EMAIL);
    try (var workers = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      var first = workers.submit(() -> service.execute(run.id()));
      try {
        assertThat(entered.await(5, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
        workers
            .submit(() -> service.execute(run.id()))
            .get(5, java.util.concurrent.TimeUnit.SECONDS);
      } finally {
        release.countDown();
      }
      first.get(5, java.util.concurrent.TimeUnit.SECONDS);
    }
    verify(client, org.mockito.Mockito.times(1)).forecast(any());
    assertThat(run.status()).isEqualTo(ForecastRunStatus.SUCCEEDED);
  }

  private static TimeSeriesResult timeSeries(MetricId id, int nonNullPoints, LocalDate from) {
    List<MetricPoint> points = new ArrayList<>();
    for (int i = 0; i < nonNullPoints; i++) {
      points.add(new MetricPoint(from.plusDays(i), new BigDecimal(100 + i)));
    }
    return new TimeSeriesResult(
        id,
        List.of(new MetricSeries(null, points)),
        List.of(),
        new MetricProvenance(
            id,
            "1",
            new TimeRange(from, from.plusDays(nonNullPoints - 1L), Calendar.CALENDAR),
            TimeGrain.DAY,
            "resolved_daily_sales",
            NOW,
            List.of(),
            "1"));
  }

  @Test
  void executeUsesOriginalCheckedSnapshotEvenAfterResolvedInputsChange() {
    when(queries.query(any())).thenReturn(timeSeries(MetricId.SALES_NET, 20, SEP_01));
    when(client.forecast(any())).thenReturn(new ForecastModelResponse(List.of(), List.of(), null));
    ForecastRun run = service.submit("sales.net", List.of(), SEP_01, 7, EMAIL);
    ForecastModelRequest original = run.inputSnapshot().request();
    org.mockito.Mockito.clearInvocations(queries);
    when(queries.query(any()))
        .thenThrow(new IllegalStateException("new inputs must not be queried"));
    service.execute(run.id());
    assertThat(run.status()).isEqualTo(ForecastRunStatus.SUCCEEDED);
    verify(client).forecast(original);
    org.mockito.Mockito.verifyNoInteractions(queries);
    assertThat(run.inputSnapshot().capturedAt()).isEqualTo(NOW);
  }

  @Test
  void legacyQueuedRunDoesNotInventOriginalInputs() {
    ForecastRun run = ForecastRun.create("sales.net", List.of(), SEP_01, TODAY, 7, EMAIL, NOW);
    runs.save(run);
    service.execute(run.id());
    assertThat(run.status()).isEqualTo(ForecastRunStatus.FAILED);
    assertThat(run.errorMessage()).contains("Original input snapshot unavailable");
    org.mockito.Mockito.verifyNoInteractions(client);
  }
}
