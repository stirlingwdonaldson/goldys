package com.goldys.platform.forecasting;

import com.goldys.platform.semantic.ReservationPickupQuery;
import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricCatalog;
import com.goldys.platform.semantic.catalog.MetricId;
import com.goldys.platform.semantic.catalog.MetricPoint;
import com.goldys.platform.semantic.catalog.MetricQuery;
import com.goldys.platform.semantic.catalog.MetricQueryService;
import com.goldys.platform.semantic.catalog.MetricResult;
import com.goldys.platform.semantic.catalog.MetricSeries;
import com.goldys.platform.semantic.catalog.TimeGrain;
import com.goldys.platform.semantic.catalog.TimeRange;
import com.goldys.platform.semantic.catalog.TimeSeriesResult;
import jakarta.annotation.PostConstruct;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.RejectedExecutionException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Service;

@Service
public class ForecastService {

  static final int MIN_HISTORY_POINTS = 14;

  static final List<String> QUANTILES = List.of("0.1", "0.5", "0.9");

  private static final String MODEL_VERSION = "timesfm-3.0-r2";
  private static final String INTERRUPTED_MESSAGE = "service restarted before completion";

  private final Set<UUID> executing = ConcurrentHashMap.newKeySet();

  private final ForecastRunRepository runs;
  private final MetricQueryService queries;
  private final MetricCatalog catalog;
  private final ForecastModelClient client;
  private final ReservationPickupQuery pickup;
  private final TaskExecutor executor;
  private final TimesFmProperties properties;
  private final Clock clock;

  @Autowired
  public ForecastService(
      ForecastRunRepository runs,
      MetricQueryService queries,
      MetricCatalog catalog,
      ForecastModelClient client,
      ReservationPickupQuery pickup,
      @Qualifier("applicationTaskExecutor") TaskExecutor executor,
      TimesFmProperties properties,
      @Qualifier("venueCalendarClock") Clock clock) {
    this.runs = runs;
    this.queries = queries;
    this.catalog = catalog;
    this.client = client;
    this.pickup = pickup;
    this.executor = executor;
    this.properties = properties;
    this.clock = clock;
  }

  public ForecastRun submit(
      String targetMetric,
      List<String> covariateMetrics,
      LocalDate historyFrom,
      int horizonDays,
      String email) {
    if (targetMetric == null) {
      throw new IllegalArgumentException("targetMetric is required");
    }
    if (historyFrom == null) {
      throw new IllegalArgumentException("historyFrom is required");
    }
    if (!properties.enabled()) {
      throw new IllegalStateException("forecasting is not enabled");
    }
    if (horizonDays < 1 || horizonDays > 90) {
      throw new IllegalArgumentException("horizon must be between 1 and 90 days");
    }
    MetricId target = requireForecastable(targetMetric);
    if (covariateMetrics == null || !covariateMetrics.isEmpty()) {
      throw new IllegalArgumentException(
          "The net-revenue model uses fixed supporting inputs; custom covariates are not supported");
    }
    LocalDate historyTo = LocalDate.now(clock).minusDays(1);
    if (historyFrom.isAfter(historyTo)) {
      throw new IllegalArgumentException(
          "historyFrom must not be after historyTo (" + historyTo + ")");
    }
    TimeRange range = new TimeRange(historyFrom, historyTo, Calendar.CALENDAR);
    ForecastInputSnapshot snapshot = captureInput(target, range, horizonDays);
    long resolvedPoints =
        snapshot.request().net().stream().filter(java.util.Objects::nonNull).count();
    if (resolvedPoints < MIN_HISTORY_POINTS) {
      throw new IllegalArgumentException(
          "insufficient history for "
              + targetMetric
              + ": "
              + resolvedPoints
              + " resolved points (need "
              + MIN_HISTORY_POINTS
              + ")");
    }
    ForecastRun run =
        ForecastRun.create(
            targetMetric,
            covariateMetrics,
            historyFrom,
            historyTo,
            horizonDays,
            email,
            clock.instant());
    run.captureInput(snapshot);
    runs.save(run);
    UUID runId = run.id();
    try {
      executor.execute(() -> execute(runId));
    } catch (RejectedExecutionException e) {
      run.markFailed("Forecast dispatch rejected; create a new forecast");
      runs.save(run);
    }
    return run;
  }

  public void execute(UUID runId) {
    if (!executing.add(runId)) return;
    try {
      executeQueued(runId);
    } finally {
      executing.remove(runId);
    }
  }

  private void executeQueued(UUID runId) {
    ForecastRun run =
        runs.findById(runId)
            .orElseThrow(() -> new IllegalStateException("unknown forecast run: " + runId));
    if (run.status() != ForecastRunStatus.QUEUED) return;
    run.markRunning();
    runs.save(run);

    long startNanos = System.nanoTime();
    try {
      if (run.inputSnapshot() == null) {
        run.markFailed("Original input snapshot unavailable; create a new forecast");
        runs.save(run);
        return;
      }
      ForecastModelRequest request = run.inputSnapshot().request();
      ForecastModelResponse response = client.forecast(request);
      String modelVersion =
          response.modelVersion() == null ? MODEL_VERSION : response.modelVersion();
      BiasCorrection.Factors bias = biasFactors(run, modelVersion);
      List<String> warnings =
          new ArrayList<>(response.warnings() == null ? List.of() : response.warnings());
      if (!bias.isIdentity()) {
        warnings.add(
            String.format(
                "Adjusted three-quarters toward recent accuracy (%d past days): "
                    + "next 7 days x%.3f, days 8-14 x%.3f, later x%.3f",
                bias.days(), bias.week1(), bias.week2(), bias.later()));
      }
      run.markSucceeded(
          toForecastDays(response, run.historyTo(), bias),
          null,
          warnings,
          modelVersion,
          elapsedMs(startNanos));
    } catch (RuntimeException e) {
      run.markFailed(failureMessage(e));
    }
    runs.save(run);
  }

  MetricSeries series(MetricId id, TimeRange range) {
    return result(id, range).series().getFirst();
  }

  private TimeSeriesResult result(MetricId id, TimeRange range) {
    MetricResult result = queries.query(new MetricQuery(id, range, TimeGrain.DAY, Set.of(), null));
    if (!(result instanceof TimeSeriesResult timeSeries) || timeSeries.series().size() != 1) {
      throw new IllegalStateException(
          "metric " + id.value() + " must return exactly one time series");
    }
    return timeSeries;
  }

  private ForecastInputSnapshot captureInput(MetricId target, TimeRange history, int horizon) {
    Map<String, com.goldys.platform.semantic.catalog.MetricProvenance> provenance =
        new LinkedHashMap<>();
    List<String> notices = new ArrayList<>();
    TimeRange future =
        new TimeRange(history.from(), history.to().plusDays(horizon), Calendar.CALENDAR);
    List<MetricPoint> net = captureSeries(target, history, provenance, notices);
    List<MetricPoint> food = captureSeries(MetricId.SALES_FOOD, history, provenance, notices);
    List<MetricPoint> bev = captureSeries(MetricId.SALES_BEV, history, provenance, notices);
    List<MetricPoint> covers =
        captureSeries(MetricId.RESERVATIONS_BOOKED_COVERS, future, provenance, notices);
    List<List<BigDecimal>> pickupCurve =
        PickupCurve.from(
            pickup.pickup(history.to().minusDays(364), history.to(), PickupCurve.MAX_LEAD));
    if (pickupCurve == null) {
      notices.add("No booking pickup history; the model estimates late bookings on its own");
    }
    notices.add(
        "Forecast uses an immutable input snapshot; incomplete inputs remain gaps, not zero");
    List<LocalDate> axis = ForecastSeriesAssembler.axis(history.from(), future.to());
    return new ForecastInputSnapshot(
        new ForecastModelRequest(
            axis,
            ForecastSeriesAssembler.align(axis, net),
            ForecastSeriesAssembler.align(axis, covers),
            ForecastSeriesAssembler.align(axis, food),
            ForecastSeriesAssembler.align(axis, bev),
            horizon,
            QUANTILES,
            pickupCurve,
            salesHistory(target, history.to())),
        provenance,
        notices,
        clock.instant());
  }

  private SalesHistory salesHistory(MetricId target, LocalDate historyTo) {
    LocalDate from = SalesHistory.from(historyTo);
    return SalesHistory.of(
        historyTo,
        series(target, new TimeRange(from, historyTo, Calendar.CALENDAR)).points(),
        pickup.pickup(from, historyTo.plusDays(SalesHistory.LEAD_DAYS), SalesHistory.LEAD_DAYS));
  }

  private List<MetricPoint> captureSeries(
      MetricId id,
      TimeRange range,
      Map<String, com.goldys.platform.semantic.catalog.MetricProvenance> provenance,
      List<String> notices) {
    TimeSeriesResult result = result(id, range);
    provenance.put(id.value(), result.provenance());
    result.notices().forEach(n -> notices.add(id.value() + ": " + n));
    return result.series().getFirst().points();
  }

  @PostConstruct
  void failInterruptedRuns() {
    for (ForecastRunStatus status : List.of(ForecastRunStatus.QUEUED, ForecastRunStatus.RUNNING)) {
      for (ForecastRun run : runs.findByStatus(status)) {
        run.markFailed(INTERRUPTED_MESSAGE);
        runs.save(run);
      }
    }
  }

  private MetricId requireForecastable(String metric) {
    MetricId id = MetricId.fromValue(metric);
    if (!ForecastableMetrics.forecastable(id)) {
      throw new IllegalArgumentException("metric is not forecastable: " + metric);
    }
    catalog.definition(id);
    return id;
  }

  private BiasCorrection.Factors biasFactors(ForecastRun run, String modelVersion) {
    LocalDate today = run.historyTo().plusDays(1);
    LocalDate windowStart = today.minusDays(BiasCorrection.WINDOW_DAYS);
    List<ForecastOutcome> prior =
        runs.latestOutcomes(run.targetMetric(), windowStart.minusDays(90)).stream()
            .filter(past -> modelVersion.equals(past.modelVersion()))
            .toList();
    if (prior.isEmpty()) return BiasCorrection.Factors.NONE;
    Map<LocalDate, BigDecimal> actuals = new LinkedHashMap<>();
    for (MetricPoint point :
        series(
                MetricId.fromValue(run.targetMetric()),
                new TimeRange(windowStart, today.minusDays(1), Calendar.CALENDAR))
            .points()) {
      if (point.value() != null) actuals.put(point.bucketStart(), point.value());
    }
    return BiasCorrection.from(prior, actuals, today);
  }

  private List<ForecastDay> toForecastDays(
      ForecastModelResponse response, LocalDate historyTo, BiasCorrection.Factors bias) {
    List<ForecastDay> days = new ArrayList<>(response.forecast().size());
    for (ForecastModelResponse.Day day : response.forecast()) {
      double k = bias.forLead(java.time.temporal.ChronoUnit.DAYS.between(historyTo, day.date()));
      Map<String, BigDecimal> quantiles = new LinkedHashMap<>();
      BigDecimal median = BiasCorrection.apply(day.median(), k);
      quantiles.put("0.1", BiasCorrection.widen(BiasCorrection.apply(day.p10(), k), median));
      quantiles.put("0.5", median);
      quantiles.put("0.9", BiasCorrection.widen(BiasCorrection.apply(day.p90(), k), median));
      days.add(
          new ForecastDay(
              day.date(),
              quantiles,
              BiasCorrection.apply(day.food(), k),
              BiasCorrection.apply(day.bev(), k),
              day.baseline(),
              day.bookedCovers(),
              flag(day.publicHoliday()),
              day.publicHolidayName(),
              flag(day.publicHolidayEve()),
              flag(day.dayAfterPublicHoliday()),
              flag(day.schoolHoliday()),
              flag(day.uniInSession()),
              day.serviceTempMaxC(),
              day.serviceRainMm(),
              day.weatherSource(),
              day.observedBookedCovers(),
              day.median(),
              day.trial()));
    }
    return days;
  }

  private static Boolean flag(Integer value) {
    return value == null ? null : value == 1;
  }

  private String failureMessage(RuntimeException e) {
    if (e instanceof ForecastModelException) {
      return e.getMessage();
    }
    return "unexpected error: " + e.getClass().getSimpleName();
  }

  private long elapsedMs(long startNanos) {
    return (System.nanoTime() - startNanos) / 1_000_000L;
  }
}
