package com.goldys.platform.ingestion;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class IngestionDayActivity {
  public static final Set<String> SIGN_IN_TYPES =
      Set.of("OPENTABLE_SIGN_IN_NEEDED", "CONNECTOR_AUTH_FAILED");

  private static final String RUN_DAY = "(r.started_at at time zone ?)::date";
  private static final String IN_DAYS =
      " r.started_at>=? and r.started_at<? and not " + IngestionRunRepository.COMPANION_RUN;

  private final JdbcTemplate jdbc;

  public IngestionDayActivity(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public record Activity(String source, LocalDate date, long runs, long landed) {}

  public record Flag(
      String source,
      LocalDate date,
      String connectorName,
      String type,
      String failureClass,
      boolean closed,
      long runs,
      UUID latestRunId) {}

  public record ConnectorRuns(
      String source,
      String connectorName,
      Instant lastRunAt,
      Instant lastSuccessAt,
      boolean latestRunNeedsSignIn) {}

  public List<Activity> activity(LocalDate from, LocalDate to, ZoneId zone) {
    return jdbc.query(
        "select r.source_system,"
            + RUN_DAY
            + " run_day,count(*) runs,"
            + " coalesce(sum((select count(*) from raw_record x where x.ingestion_run_id=r.id)),0) landed"
            + " from ingestion_run r where"
            + IN_DAYS
            + " group by 1,2",
        (rs, i) ->
            new Activity(
                rs.getString(1), rs.getObject(2, LocalDate.class), rs.getLong(3), rs.getLong(4)),
        zone.getId(),
        start(from, zone),
        start(to.plusDays(1), zone));
  }

  public List<Flag> flags(LocalDate from, LocalDate to, ZoneId zone) {
    return jdbc.query(
        "select r.source_system,"
            + RUN_DAY
            + " run_day,r.connector_name,f.failure_type,f.note,"
            + " exists(select 1 from ingestion_incident_resolution z where z.failed_run_id=r.id) closed,"
            + " count(distinct r.id) runs,(array_agg(r.id order by r.started_at desc))[1] latest"
            + " from ingestion_failure f join ingestion_run r on r.id=f.ingestion_run_id where"
            + IN_DAYS
            + " group by 1,2,3,4,5,6",
        (rs, i) ->
            new Flag(
                rs.getString(1),
                rs.getObject(2, LocalDate.class),
                rs.getString(3),
                rs.getString(4),
                FailureTaxonomy.classify(rs.getString(4), rs.getString(3), rs.getBoolean(5)).name(),
                rs.getBoolean(6),
                rs.getLong(7),
                rs.getObject(8, UUID.class)),
        zone.getId(),
        start(from, zone),
        start(to.plusDays(1), zone));
  }

  public List<ConnectorRuns> connectorRuns() {
    String[] signIn = SIGN_IN_TYPES.toArray(String[]::new);
    return jdbc.query(
        """
        select r.source_system,r.connector_name,max(r.started_at) last_run,
          max(r.started_at) filter (where r.status in ('SUCCESS','NO_NEW_DATA')
            and not exists (select 1 from ingestion_failure f where f.ingestion_run_id=r.id
              and f.failure_type = any(?))) last_success
        from ingestion_run r where not """
            + IngestionRunRepository.COMPANION_RUN
            + """
         group by 1,2
        """,
        (rs, i) -> {
          String source = rs.getString(1);
          String connector = rs.getString(2);
          Instant lastRun = instant(rs.getTimestamp(3));
          return new ConnectorRuns(
              source,
              connector,
              lastRun,
              instant(rs.getTimestamp(4)),
              latestRunNeedsSignIn(source, connector, signIn));
        },
        (Object) signIn);
  }

  private boolean latestRunNeedsSignIn(String source, String connector, String[] signIn) {
    Boolean needed =
        jdbc.queryForObject(
            """
            select exists (select 1 from ingestion_failure f where f.failure_type = any(?)
              and f.ingestion_run_id = (select r.id from ingestion_run r
                where r.source_system=? and r.connector_name=? and r.status<>'RUNNING'
                order by r.started_at desc limit 1))
            """,
            Boolean.class,
            signIn,
            source,
            connector);
    return Boolean.TRUE.equals(needed);
  }

  /**
   * Start of the latest completed run whose pull of {@code dataset} did not fail. A failure without
   * scopes cannot be attributed to a dataset, so it counts against every dataset of that run.
   */
  public java.util.Optional<Instant> lastCleanDatasetPull(
      String source, String connector, String dataset) {
    List<Timestamp> found =
        jdbc.query(
            """
            select max(r.started_at) from ingestion_run r
            where r.source_system=? and r.connector_name=? and r.completed_at is not null
              and r.status in ('SUCCESS','NO_NEW_DATA','PARTIAL')
              and not exists (select 1 from ingestion_failure f
                where f.ingestion_run_id=r.id and not f.note
                  and (f.failure_scopes is null
                    or jsonb_typeof(f.failure_scopes) <> 'array'
                    or jsonb_array_length(f.failure_scopes) = 0
                    or f.failure_scopes @> jsonb_build_array(jsonb_build_object('scope', ?::text))))
            """,
            (rs, i) -> rs.getTimestamp(1),
            source,
            connector,
            dataset);
    return found.isEmpty()
        ? java.util.Optional.empty()
        : java.util.Optional.ofNullable(instant(found.getFirst()));
  }

  private static Timestamp start(LocalDate day, ZoneId zone) {
    return Timestamp.from(day.atStartOfDay(zone).toInstant());
  }

  private static Instant instant(Timestamp value) {
    return value == null ? null : value.toInstant();
  }
}
