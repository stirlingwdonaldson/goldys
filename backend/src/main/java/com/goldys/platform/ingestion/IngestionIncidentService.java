package com.goldys.platform.ingestion;

import com.goldys.platform.auth.PermissionAction;
import com.goldys.platform.auth.PermissionService;
import com.goldys.platform.auth.ResourceKey;
import com.goldys.platform.auth.UserRole;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IngestionIncidentService {
  private static final String RECOVERY_PROOF = IncidentClosure.RECOVERY_PROOF + " and failed.id=?";

  private final JdbcTemplate jdbc;
  private final IngestionRunRepository runs;
  private final IngestionFailureRepository failures;
  private final IngestionStageRepository stages;
  private final PermissionService permissions;
  private final IncidentClosure closure;

  IngestionIncidentService(
      JdbcTemplate jdbc,
      IngestionRunRepository runs,
      IngestionFailureRepository failures,
      IngestionStageRepository stages,
      PermissionService permissions,
      IncidentClosure closure) {
    this.jdbc = jdbc;
    this.closure = closure;
    this.runs = runs;
    this.failures = failures;
    this.stages = stages;
    this.permissions = permissions;
  }

  @Transactional(readOnly = true)
  public RunEvidence evidence(UserRole role, UUID runId) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.READ);
    var run = runs.findById(runId).orElseThrow(() -> new IllegalArgumentException("Unknown run"));
    var raw =
        jdbc.query(
            """
        select r.id,r.payload_sha256,r.source_record_ref,r.fetcher_identity,
          (select parent_raw_id from ingestion_companion_evidence c where c.raw_id=r.id) parent_raw_id
        from raw_record r where r.ingestion_run_id=? order by r.fetched_at,r.id limit 101
        """,
            (rs, n) ->
                new RawEvidence(
                    rs.getObject("id", UUID.class),
                    rs.getString("payload_sha256"),
                    rs.getString("source_record_ref"),
                    rs.getString("fetcher_identity"),
                    rs.getObject("parent_raw_id", UUID.class)),
            runId);
    var companions =
        jdbc.queryForList(
            """
        select child.ingestion_run_id from ingestion_companion_evidence link
        join raw_record parent on parent.id=link.parent_raw_id
        join raw_record child on child.id=link.raw_id
        where parent.ingestion_run_id=? order by child.id limit 100
        """,
            UUID.class,
            runId);
    var resolution =
        jdbc.queryForList(
            "select recovery_run_id from ingestion_incident_resolution where failed_run_id=?",
            UUID.class,
            runId);
    var counts =
        jdbc.queryForMap(
            "select fetched_count,processed_count,deferred_count from ingestion_run where id=?",
            runId);
    var failureRows = failures.findByIngestionRunIdOrderByOccurredAtAsc(runId);
    var reasons =
        failureRows.stream().limit(100).map(f -> failureDetail(f, run.connectorName())).toList();
    var failureEvidence =
        failureRows.stream()
            .limit(100)
            .map(
                f -> {
                  FailureDetail detail = failureDetail(f, run.connectorName());
                  return new FailureEvidence(
                      detail.type(),
                      detail.message(),
                      detail.at(),
                      f.failureScopes(),
                      f.note(),
                      detail.failureClass());
                })
            .toList();
    return new RunEvidence(
        run.id(),
        run.sourceSystem(),
        run.connectorName(),
        run.status().name(),
        run.startedAt(),
        reasons,
        failureEvidence,
        stages.findByIngestionRunId(runId).stream()
            .map(
                s ->
                    new StageEvidence(
                        s.stage().name(), s.outcome().name(), s.dataset(), s.occurredAt()))
            .toList(),
        raw.stream().limit(100).toList(),
        raw.size() > 100,
        companions,
        resolution.isEmpty() ? null : resolution.getFirst(),
        ((Number) counts.get("fetched_count")).intValue(),
        nullableCount(counts.get("processed_count")),
        nullableCount(counts.get("deferred_count")));
  }

  private static FailureDetail failureDetail(IngestionFailure failure, String connectorName) {
    boolean actionable =
        failure.note()
            || failure.failureType().equals("INVOICE_IDENTITY_WITHHELD")
            || failure.failureType().equals("INVOICE_REVISION_WITHHELD");
    String type =
        actionable
                || failure
                    .failureType()
                    .matches("PROCESSING_(PARSED|CANONICALIZED|ENRICHED)_FAILED")
            ? failure.failureType()
            : IngestionDiagnostics.historicalType(failure.failureType());
    return new FailureDetail(
        type,
        actionable ? failure.detail() : IngestionDiagnostics.detail(failure.failureType()),
        failure.occurredAt(),
        null,
        FailureTaxonomy.classify(failure.failureType(), connectorName, failure.note()).name());
  }

  @Transactional(readOnly = true, timeout = 30)
  public FailurePage failedRuns(UserRole role, Instant through, UUID after, int limit) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.READ);
    requireLimit(limit);
    if (through == null)
      throw new IllegalArgumentException("A fixed investigation cutoff is required");
    var rows =
        jdbc.query(
            """
        select r.id,r.source_system,r.connector_name,r.status,r.started_at,
          (select count(*) from raw_record raw where raw.ingestion_run_id=r.id) raw_count,
          (select recovery_run_id from ingestion_incident_resolution i where i.failed_run_id=r.id) recovery_run_id
        from ingestion_run r where r.status in ('FAILED','PARTIAL') and r.started_at<=?
          and not """
                + IngestionRunRepository.COMPANION_RUN
                + """
          and (cast(? as uuid) is null or r.id>cast(? as uuid))
        order by r.id limit ?
        """,
            (rs, n) ->
                new FailedRun(
                    rs.getObject("id", UUID.class),
                    rs.getString("source_system"),
                    rs.getString("connector_name"),
                    rs.getString("status"),
                    rs.getTimestamp("started_at").toInstant(),
                    rs.getLong("raw_count"),
                    rs.getObject("recovery_run_id", UUID.class)),
            java.sql.Timestamp.from(through),
            after,
            after,
            limit + 1);
    var visible = rows.stream().limit(limit).toList();
    return new FailurePage(
        through, visible, rows.size() > limit ? visible.getLast().runId() : null);
  }

  @Transactional(readOnly = true, timeout = 30)
  public RecoveryPage recoveryCandidates(UserRole role, UUID failedRun, UUID after, int limit) {
    permissions.require(role, new ResourceKey("connectors"), PermissionAction.READ);
    requireLimit(limit);
    if (failedRun == null || !runs.existsById(failedRun))
      throw new IllegalArgumentException("Unknown run");
    var rows =
        jdbc.query(
            RECOVERY_PROOF
                + """
         and (cast(? as uuid) is null or success.id>cast(? as uuid))
         order by success.id limit ?
        """,
            (rs, n) ->
                new RecoveryCandidate(
                    rs.getObject("recovery_run_id", UUID.class),
                    rs.getObject("failed_raw_id", UUID.class),
                    rs.getObject("recovery_raw_id", UUID.class),
                    IncidentClosure.BYTE_IDENTITY),
            failedRun,
            after,
            after,
            limit + 1);
    var visible = rows.stream().limit(limit).toList();
    if (after == null && rows.size() <= limit) {
      var covered =
          closure.coverageCandidates(failedRun).stream()
              .map(
                  c ->
                      new RecoveryCandidate(
                          c.recoveryRunId(), null, null, IncidentClosure.COVERAGE))
              .limit(limit - visible.size())
              .toList();
      return new RecoveryPage(
          java.util.stream.Stream.concat(visible.stream(), covered.stream()).toList(), null);
    }
    return new RecoveryPage(
        visible, rows.size() > limit ? visible.getLast().recoveryRunId() : null);
  }

  private static void requireLimit(int limit) {
    if (limit < 1 || limit > 100)
      throw new IllegalArgumentException("Limit must be between 1 and 100");
  }

  public record FailedRun(
      UUID runId,
      String source,
      String connectorName,
      String recordedStatus,
      Instant startedAt,
      long rawRecords,
      UUID recoveryRunId) {}

  public record FailurePage(Instant through, List<FailedRun> runs, UUID nextAfter) {}

  public record RecoveryCandidate(
      UUID recoveryRunId, UUID failedRawId, UUID recoveryRawId, String basis) {}

  public record RecoveryPage(List<RecoveryCandidate> candidates, UUID nextAfter) {}

  @Transactional
  public void resolve(UserRole role, UUID actor, UUID failedRun, UUID recoveryRun) {
    permissions.require(
        role, new ResourceKey("ingestion.incident-resolution"), PermissionAction.WRITE);
    if (actor == null || failedRun == null || recoveryRun == null || failedRun.equals(recoveryRun))
      throw new IllegalArgumentException(
          "Distinct failed and recovery runs and an actor are required");
    java.util.stream.Stream.of(failedRun, recoveryRun)
        .sorted()
        .forEach(
            id ->
                runs.findByIdForUpdate(id)
                    .orElseThrow(() -> new IllegalArgumentException("Unknown run")));
    boolean alreadyResolved =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select exists(select 1 from ingestion_incident_resolution where failed_run_id=?)",
                Boolean.class,
                failedRun));
    if (!alreadyResolved && !closure.close(failedRun, recoveryRun, actor))
      throw new IllegalArgumentException(
          "Recovery must prove successful processing of the exact retained payload, or a later successful run of the same connector, scope and venue day; unrelated, partial or unscoped recovery is not sufficient");
  }

  @Transactional
  public ClosureSummary closeProvenFailures(UserRole role, boolean dryRun) {
    permissions.require(
        role, new ResourceKey("ingestion.incident-resolution"), PermissionAction.WRITE);
    var closures = closure.closeAllProven(dryRun);
    var byConnector = new java.util.TreeMap<String, Long>();
    for (var c : closures) {
      String connector =
          runs.findById(c.failedRunId()).map(IngestionRun::connectorName).orElse("unknown");
      byConnector.merge(connector + ":" + c.basis(), 1L, Long::sum);
    }
    return new ClosureSummary(dryRun, closures.size(), byConnector);
  }

  public record ClosureSummary(
      boolean dryRun, int closedRuns, java.util.Map<String, Long> byConnectorAndBasis) {}

  private static Integer nullableCount(Object value) {
    return value == null ? null : ((Number) value).intValue();
  }

  public record RawEvidence(
      UUID rawId, String sha256, String deliveryRef, String fetcherIdentity, UUID parentRawId) {}

  public record StageEvidence(String stage, String outcome, String dataset, Instant at) {}

  public record FailureEvidence(
      String type,
      String message,
      Instant at,
      List<com.goldys.platform.ingestion.port.ConnectorFailureScope> scopes,
      boolean note,
      String failureClass) {}

  public record RunEvidence(
      UUID runId,
      String source,
      String connectorName,
      String recordedStatus,
      Instant startedAt,
      List<FailureDetail> reasons,
      List<FailureEvidence> failures,
      List<StageEvidence> stages,
      List<RawEvidence> rawRecords,
      boolean moreRawRecords,
      List<UUID> companionRunIds,
      UUID recoveryRunId,
      int acquired,
      Integer processed,
      Integer deferred) {}
}
