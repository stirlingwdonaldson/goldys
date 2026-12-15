package com.goldys.platform.ingestion;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IngestionRunHistoryService {
  static final int MAX_DAYS = 365;
  static final int RECENT_RUNS = 100;
  static final int RECENT_FAILURES = 200;
  private static final String IN_WINDOW =
      " r.started_at>=? and r.started_at<=? and not " + IngestionRunRepository.COMPANION_RUN;

  private final JdbcTemplate jdbc;
  private final PermissionService permissions;
  private final ZoneId venueZone;

  public IngestionRunHistoryService(
      JdbcTemplate jdbc,
      PermissionService permissions,
      @Value("${app.venue.timezone:Australia/Melbourne}") String venueZone) {
    this.jdbc = jdbc;
    this.permissions = permissions;
    this.venueZone = ZoneId.of(venueZone);
  }

  @Transactional(readOnly = true, timeout = 30)
  public IngestionRunHistory history(UserRole role, int days) {
    return history(role, days, null);
  }

  @Transactional(readOnly = true, timeout = 30)
  public IngestionRunHistory history(UserRole role, int days, String outcome) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.READ);
    if (days < 1 || days > MAX_DAYS) {
      throw new IllegalArgumentException("History days must be between 1 and " + MAX_DAYS);
    }
    String outcomeSql = outcomeFilter(outcome);
    Instant to = Instant.now();
    Instant from = to.minusSeconds(days * 86_400L);

    return new IngestionRunHistory(
        from,
        to,
        days,
        totalRuns(from, to),
        connectors(from, to),
        datasets(from, to),
        causes(from, to, false),
        causes(from, to, true),
        daily(from, to),
        recentRuns(from, to, outcomeSql),
        recentFailures(from, to),
        recentRunsTruncated(from, to, outcomeSql),
        recentFailuresTruncated(from, to),
        sourceDaily(from, to));
  }

  private static String outcomeFilter(String outcome) {
    if (outcome == null || outcome.isBlank()) return "";
    return switch (outcome) {
      case "SUCCESS" -> " and r.status='SUCCESS' ";
      case "FAILED" -> " and r.status='FAILED' ";
      case "PARTIAL" -> " and r.status='PARTIAL' ";
      case "NO_NEW_DATA" -> " and r.status='NO_NEW_DATA' ";
      case "RUNNING" -> " and r.status='RUNNING' ";
      case "problems" -> " and r.status in ('PARTIAL','FAILED') ";
      case "clean" -> " and r.status in ('SUCCESS','NO_NEW_DATA') ";
      default -> throw new IllegalArgumentException("Unknown run outcome");
    };
  }

  private long totalRuns(Instant from, Instant to) {
    Long count =
        jdbc.queryForObject(
            "select count(*) from ingestion_run r where " + IN_WINDOW,
            Long.class,
            ts(from),
            ts(to));
    return count == null ? 0 : count;
  }

  private List<IngestionRunHistory.ConnectorSummary> connectors(Instant from, Instant to) {
    Map<ConnectorKey, Instant> lastFailures = new HashMap<>();
    jdbc.query(
        """
        select r.source_system,r.connector_name,max(f.occurred_at) last_failure_at
        from ingestion_failure f join ingestion_run r on r.id=f.ingestion_run_id
        where """
            + IN_WINDOW
            + """
        and not f.note
        group by r.source_system,r.connector_name
        """,
        (RowCallbackHandler)
            rs ->
                lastFailures.put(
                    new ConnectorKey(rs.getString("source_system"), rs.getString("connector_name")),
                    rs.getTimestamp("last_failure_at").toInstant()),
        ts(from),
        ts(to));

    return jdbc.query(
        """
        select source_system,connector_name,count(*) total,
          count(*) filter (where status='SUCCESS') success,
          count(*) filter (where status='PARTIAL') partial,
          count(*) filter (where status='FAILED') failed,
          count(*) filter (where status='NO_NEW_DATA') no_new_data,
          count(*) filter (where status='RUNNING') running,
          count(*) filter (where status in ('SUCCESS','NO_NEW_DATA') and exists (
            select 1 from ingestion_failure n where n.ingestion_run_id=r.id and n.note)) with_notes,
          max(started_at) last_run_at,
          avg(extract(epoch from (completed_at-started_at))) filter (where completed_at is not null) mean_duration_seconds,
          avg(extract(epoch from (completed_at-started_at))) filter (where completed_at is not null and status in ('FAILED','PARTIAL')) mean_failure_duration_seconds
        from ingestion_run r where """
            + IN_WINDOW
            + """
        group by source_system,connector_name
        order by source_system,connector_name
        """,
        (rs, n) -> {
          String source = rs.getString("source_system");
          String connector = rs.getString("connector_name");
          return new IngestionRunHistory.ConnectorSummary(
              source,
              connector,
              rs.getLong("total"),
              rs.getLong("success"),
              rs.getLong("partial"),
              rs.getLong("failed"),
              rs.getLong("no_new_data"),
              rs.getLong("running"),
              rs.getLong("with_notes"),
              rs.getTimestamp("last_run_at").toInstant(),
              lastFailures.get(new ConnectorKey(source, connector)),
              nullableDouble(rs, "mean_duration_seconds"),
              nullableDouble(rs, "mean_failure_duration_seconds"));
        },
        ts(from),
        ts(to));
  }

  private List<IngestionRunHistory.DatasetSummary> datasets(Instant from, Instant to) {
    Map<DatasetKey, DatasetBuilder> builders = new LinkedHashMap<>();
    jdbc.query(
        """
        select r.source_system,r.connector_name,rr.fetcher_identity dataset,
          count(distinct r.id) observed_runs,count(*) records,max(rr.fetched_at) last_delivered_at
        from raw_record rr join ingestion_run r on r.id=rr.ingestion_run_id
        where """
            + IN_WINDOW
            + """
        group by r.source_system,r.connector_name,rr.fetcher_identity
        """,
        (RowCallbackHandler)
            rs -> {
              DatasetBuilder b =
                  builders.computeIfAbsent(
                      new DatasetKey(
                          rs.getString("source_system"),
                          rs.getString("connector_name"),
                          rs.getString("dataset")),
                      key -> new DatasetBuilder());
              b.observedRuns = rs.getLong("observed_runs");
              b.records = rs.getLong("records");
              b.lastDeliveredAt = instant(rs, "last_delivered_at");
            },
        ts(from),
        ts(to));

    for (FailureScopeRow row : scopeRows(from, to, false)) {
      DatasetBuilder b =
          builders.computeIfAbsent(
              new DatasetKey(row.source(), row.connectorName(), row.dataset()),
              key -> new DatasetBuilder());
      b.failedRuns += row.failedRuns();
      b.failureCount += row.failureCount();
      b.lastFailureAt = later(b.lastFailureAt, row.lastFailureAt());
      b.failureTypes.add(row.failureType());
    }

    return builders.entrySet().stream()
        .map(
            e ->
                new IngestionRunHistory.DatasetSummary(
                    e.getKey().source(),
                    e.getKey().connector(),
                    e.getKey().dataset(),
                    e.getValue().observedRuns,
                    e.getValue().records,
                    e.getValue().lastDeliveredAt,
                    e.getValue().failedRuns,
                    e.getValue().failureCount,
                    e.getValue().lastFailureAt,
                    List.copyOf(e.getValue().failureTypes)))
        .toList();
  }

  private List<IngestionRunHistory.FailureCause> causes(Instant from, Instant to, boolean notes) {
    Map<CauseKey, Set<String>> causeDatasets = new LinkedHashMap<>();
    for (FailureScopeRow row : scopeRows(from, to, notes)) {
      causeDatasets
          .computeIfAbsent(
              new CauseKey(row.source(), row.connectorName(), row.failureType()),
              key -> new TreeSet<>())
          .add(row.dataset());
    }

    return jdbc.query(
        """
        select r.source_system,r.connector_name,f.failure_type,count(*) failure_count,
          min(f.occurred_at) first_at,max(f.occurred_at) last_at,
          (array_agg(f.detail order by f.occurred_at desc,f.id desc)
            filter (where f.detail is not null))[1] example
        from ingestion_failure f join ingestion_run r on r.id=f.ingestion_run_id
        where """
            + IN_WINDOW
            + """
        and f.note=?
        group by r.source_system,r.connector_name,f.failure_type
        order by last_at desc
        """,
        (rs, n) -> {
          String source = rs.getString("source_system");
          String connector = rs.getString("connector_name");
          String type = rs.getString("failure_type");
          return new IngestionRunHistory.FailureCause(
              source,
              connector,
              type,
              rs.getLong("failure_count"),
              rs.getTimestamp("first_at").toInstant(),
              rs.getTimestamp("last_at").toInstant(),
              rs.getString("example"),
              List.copyOf(
                  causeDatasets.getOrDefault(
                      new CauseKey(source, connector, type), Collections.emptySet())),
              FailureTaxonomy.classify(type, connector, notes).name());
        },
        ts(from),
        ts(to),
        notes);
  }

  private List<IngestionRunHistory.DayOutcome> daily(Instant from, Instant to) {
    Map<String, DayBuilder> days = new LinkedHashMap<>();
    for (LocalDate day = from.atZone(ZoneOffset.UTC).toLocalDate();
        !day.isAfter(to.atZone(ZoneOffset.UTC).toLocalDate());
        day = day.plusDays(1)) {
      days.put(day.toString(), new DayBuilder());
    }
    jdbc.query(
        """
        select to_char((started_at at time zone 'UTC')::date,'YYYY-MM-DD') run_day,status,count(*) run_count
        from ingestion_run r where """
            + IN_WINDOW
            + """
        group by 1,2 order by 1
        """,
        (RowCallbackHandler)
            rs -> {
              DayBuilder b = days.get(rs.getString("run_day"));
              if (b == null) return;
              b.add(rs.getString("status"), rs.getLong("run_count"));
            },
        ts(from),
        ts(to));

    return days.entrySet().stream()
        .map(
            e ->
                new IngestionRunHistory.DayOutcome(
                    e.getKey(),
                    e.getValue().success,
                    e.getValue().partial,
                    e.getValue().failed,
                    e.getValue().noNewData,
                    e.getValue().running))
        .toList();
  }

  private IngestionRunHistory.SourceDaily sourceDaily(Instant from, Instant to) {
    Map<List<String>, DayBuilder> cells = new LinkedHashMap<>();
    jdbc.query(
        """
        select r.source_system source,
               to_char((r.started_at at time zone ?)::date,'YYYY-MM-DD') run_day,
               r.status, count(*) run_count
        from ingestion_run r where """
            + IN_WINDOW
            + """
        group by 1,2,3 order by 1,2
        """,
        (RowCallbackHandler)
            rs ->
                cells
                    .computeIfAbsent(
                        List.of(rs.getString("source"), rs.getString("run_day")),
                        key -> new DayBuilder())
                    .add(rs.getString("status"), rs.getLong("run_count")),
        venueZone.getId(),
        ts(from),
        ts(to));
    return new IngestionRunHistory.SourceDaily(
        venueZone.getId(),
        from.atZone(venueZone).toLocalDate().toString(),
        to.atZone(venueZone).toLocalDate().toString(),
        cells.entrySet().stream()
            .map(
                e ->
                    new IngestionRunHistory.SourceDay(
                        e.getKey().get(0),
                        e.getKey().get(1),
                        e.getValue().success,
                        e.getValue().partial,
                        e.getValue().failed,
                        e.getValue().noNewData,
                        e.getValue().running))
            .toList());
  }

  private List<IngestionRunHistory.Run> recentRuns(Instant from, Instant to, String outcomeSql) {
    List<RunRow> rows =
        jdbc.query(
            """
            select id,source_system,connector_name,status,started_at,completed_at,
              fetched_count,persisted_count,failure_summary,
              resolution.recovery_run_id closed_by_run_id,resolution.basis closure_basis
            from ingestion_run r
            left join ingestion_incident_resolution resolution on resolution.failed_run_id=r.id
            where """
                + IN_WINDOW
                + outcomeSql
                + """
            order by started_at desc,id desc limit ?
            """,
            (rs, n) ->
                new RunRow(
                    rs.getObject("id", UUID.class),
                    rs.getString("source_system"),
                    rs.getString("connector_name"),
                    rs.getString("status"),
                    rs.getTimestamp("started_at").toInstant(),
                    instant(rs, "completed_at"),
                    rs.getLong("fetched_count"),
                    rs.getLong("persisted_count"),
                    rs.getString("failure_summary"),
                    rs.getObject("closed_by_run_id", UUID.class),
                    rs.getString("closure_basis")),
            ts(from),
            ts(to),
            RECENT_RUNS + 1);
    if (rows.isEmpty()) return List.of();

    List<UUID> ids = rows.stream().limit(RECENT_RUNS).map(RunRow::id).toList();
    Map<UUID, List<IngestionRunHistory.RunDataset>> runDatasets = runDatasets(ids);
    Map<UUID, String> connectorOf = new HashMap<>();
    rows.forEach(row -> connectorOf.put(row.id(), row.connectorName()));
    Map<UUID, List<IngestionRunHistory.RunFailure>> runFailures =
        runFailures(ids, false, connectorOf);
    Map<UUID, List<IngestionRunHistory.RunFailure>> runNotes = runFailures(ids, true, connectorOf);

    return rows.stream()
        .limit(RECENT_RUNS)
        .map(
            row ->
                new IngestionRunHistory.Run(
                    row.id(),
                    row.source(),
                    row.connectorName(),
                    row.status(),
                    row.startedAt(),
                    row.completedAt(),
                    durationSeconds(row.startedAt(), row.completedAt()),
                    row.fetchedCount(),
                    row.persistedCount(),
                    row.failureSummary(),
                    runDatasets.getOrDefault(row.id(), List.of()),
                    runFailures.getOrDefault(row.id(), List.of()),
                    runNotes.getOrDefault(row.id(), List.of()),
                    row.closedByRunId(),
                    row.closureBasis()))
        .toList();
  }

  private Map<UUID, List<IngestionRunHistory.RunDataset>> runDatasets(List<UUID> runIds) {
    Map<UUID, List<IngestionRunHistory.RunDataset>> result = new HashMap<>();
    jdbc.query(
        "select ingestion_run_id,fetcher_identity,count(*) records,min(fetched_at) first_fetched_at,"
            + "max(fetched_at) last_fetched_at from raw_record where ingestion_run_id in ("
            + placeholders(runIds.size())
            + ") group by ingestion_run_id,fetcher_identity order by fetcher_identity",
        (RowCallbackHandler)
            rs ->
                result
                    .computeIfAbsent(
                        rs.getObject("ingestion_run_id", UUID.class), key -> new ArrayList<>())
                    .add(
                        new IngestionRunHistory.RunDataset(
                            rs.getString("fetcher_identity"),
                            rs.getLong("records"),
                            rs.getTimestamp("first_fetched_at").toInstant(),
                            rs.getTimestamp("last_fetched_at").toInstant())),
        runIds.toArray());
    return result;
  }

  private Map<UUID, List<IngestionRunHistory.RunFailure>> runFailures(
      List<UUID> runIds, boolean notes, Map<UUID, String> connectorOf) {
    Map<UUID, List<IngestionRunHistory.RunFailure>> result = new HashMap<>();
    jdbc.query(
        "select ingestion_run_id,failure_type,detail,occurred_at from ingestion_failure "
            + "where ingestion_run_id in ("
            + placeholders(runIds.size())
            + ") and note=? order by occurred_at,id",
        (RowCallbackHandler)
            rs ->
                result
                    .computeIfAbsent(
                        rs.getObject("ingestion_run_id", UUID.class), key -> new ArrayList<>())
                    .add(
                        new IngestionRunHistory.RunFailure(
                            rs.getString("failure_type"),
                            rs.getString("detail"),
                            rs.getTimestamp("occurred_at").toInstant(),
                            FailureTaxonomy.classify(
                                    rs.getString("failure_type"),
                                    connectorOf.get(rs.getObject("ingestion_run_id", UUID.class)),
                                    notes)
                                .name())),
        java.util.stream.Stream.concat(runIds.stream(), java.util.stream.Stream.of(notes))
            .toArray());
    return result;
  }

  private List<IngestionRunHistory.FailureEvent> recentFailures(Instant from, Instant to) {
    return jdbc
        .query(
            """
        select f.ingestion_run_id,r.source_system,r.connector_name,r.status run_status,
          f.failure_type,f.detail,f.occurred_at,
          (select resolution.recovery_run_id from ingestion_incident_resolution resolution
            where resolution.failed_run_id=r.id) closed_by_run_id,
          array(select coalesce(scope.value->>'scope','UNSCOPED')
                from jsonb_array_elements(coalesce(f.failure_scopes,'[]'::jsonb)) scope(value)) datasets
        from ingestion_failure f join ingestion_run r on r.id=f.ingestion_run_id
        where """
                + IN_WINDOW
                + """
        and not f.note
        order by f.occurred_at desc,f.id desc limit ?
        """,
            (rs, n) ->
                new IngestionRunHistory.FailureEvent(
                    rs.getObject("ingestion_run_id", UUID.class),
                    rs.getString("source_system"),
                    rs.getString("connector_name"),
                    rs.getString("run_status"),
                    rs.getString("failure_type"),
                    rs.getString("detail"),
                    rs.getTimestamp("occurred_at").toInstant(),
                    stringArray(rs, "datasets"),
                    FailureTaxonomy.classify(
                            rs.getString("failure_type"), rs.getString("connector_name"), false)
                        .name(),
                    rs.getObject("closed_by_run_id", UUID.class)),
            ts(from),
            ts(to),
            RECENT_FAILURES + 1)
        .stream()
        .limit(RECENT_FAILURES)
        .toList();
  }

  private boolean recentRunsTruncated(Instant from, Instant to, String outcomeSql) {
    Long count =
        jdbc.queryForObject(
            "select count(*) from (select 1 from ingestion_run r where "
                + IN_WINDOW
                + outcomeSql
                + " limit ?) x",
            Long.class,
            ts(from),
            ts(to),
            RECENT_RUNS + 1);
    return count != null && count > RECENT_RUNS;
  }

  private boolean recentFailuresTruncated(Instant from, Instant to) {
    Long count =
        jdbc.queryForObject(
            """
            select count(*) from (
              select 1 from ingestion_failure f join ingestion_run r on r.id=f.ingestion_run_id
              where """
                + IN_WINDOW
                + """
               and not f.note limit ?
            ) x
            """,
            Long.class,
            ts(from),
            ts(to),
            RECENT_FAILURES + 1);
    return count != null && count > RECENT_FAILURES;
  }

  private List<FailureScopeRow> scopeRows(Instant from, Instant to, boolean notes) {
    return jdbc.query(
        """
        select r.source_system,r.connector_name,f.failure_type,
          coalesce(scope.value->>'scope','UNSCOPED') dataset,
          count(distinct r.id) failed_runs,count(*) failure_count,max(f.occurred_at) last_failure_at
        from ingestion_failure f join ingestion_run r on r.id=f.ingestion_run_id
        left join lateral jsonb_array_elements(coalesce(f.failure_scopes,'[]'::jsonb)) scope(value) on true
        where """
            + IN_WINDOW
            + """
        and f.note=?
        group by r.source_system,r.connector_name,f.failure_type,dataset
        """,
        (rs, n) ->
            new FailureScopeRow(
                rs.getString("source_system"),
                rs.getString("connector_name"),
                rs.getString("failure_type"),
                rs.getString("dataset"),
                rs.getLong("failed_runs"),
                rs.getLong("failure_count"),
                rs.getTimestamp("last_failure_at").toInstant()),
        ts(from),
        ts(to),
        notes);
  }

  private static Timestamp ts(Instant instant) {
    return Timestamp.from(instant);
  }

  private static String placeholders(int count) {
    return String.join(",", Collections.nCopies(count, "?"));
  }

  private static Instant instant(ResultSet rs, String column) throws SQLException {
    var timestamp = rs.getTimestamp(column);
    return timestamp == null ? null : timestamp.toInstant();
  }

  private static Double nullableDouble(ResultSet rs, String column) throws SQLException {
    Number value = (Number) rs.getObject(column);
    return value == null ? null : value.doubleValue();
  }

  private static Double durationSeconds(Instant start, Instant end) {
    return end == null ? null : (end.toEpochMilli() - start.toEpochMilli()) / 1000.0;
  }

  private static Instant later(Instant current, Instant candidate) {
    return current == null || candidate.isAfter(current) ? candidate : current;
  }

  private static List<String> stringArray(ResultSet rs, String column) throws SQLException {
    Array array = rs.getArray(column);
    if (array == null) return List.of();
    Object[] values = (Object[]) array.getArray();
    return Arrays.stream(values).map(String::valueOf).toList();
  }

  private record ConnectorKey(String source, String connector) {}

  private record DatasetKey(String source, String connector, String dataset) {}

  private record CauseKey(String source, String connector, String failureType) {}

  private record FailureScopeRow(
      String source,
      String connectorName,
      String failureType,
      String dataset,
      long failedRuns,
      long failureCount,
      Instant lastFailureAt) {}

  private record RunRow(
      UUID id,
      String source,
      String connectorName,
      String status,
      Instant startedAt,
      Instant completedAt,
      long fetchedCount,
      long persistedCount,
      String failureSummary,
      UUID closedByRunId,
      String closureBasis) {}

  private static final class DatasetBuilder {
    long observedRuns;
    long records;
    Instant lastDeliveredAt;
    long failedRuns;
    long failureCount;
    Instant lastFailureAt;
    final Set<String> failureTypes = new LinkedHashSet<>();
  }

  private static final class DayBuilder {
    long success;
    long partial;
    long failed;
    long noNewData;
    long running;

    void add(String status, long count) {
      switch (status) {
        case "SUCCESS" -> success += count;
        case "PARTIAL" -> partial += count;
        case "FAILED" -> failed += count;
        case "NO_NEW_DATA" -> noNewData += count;
        case "RUNNING" -> running += count;
        default -> {}
      }
    }
  }
}
