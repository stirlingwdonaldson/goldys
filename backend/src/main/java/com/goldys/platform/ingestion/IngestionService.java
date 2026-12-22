package com.goldys.platform.ingestion;

import com.goldys.platform.ingestion.port.SourceConnector;
import com.goldys.platform.semantic.ConnectorHealth;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class IngestionService {
  private static final Clock CLOCK = Clock.systemUTC();

  private static final String PDF_ENRICHMENT_CONNECTOR = "ctb-invoice-pdf";
  private static final Duration REDELIVERY_WINDOW = Duration.ofMinutes(10);

  UUID startSftpPoll() {
    return startSftpPoll(ScheduledAdmissionAccounting.Trigger.MANUAL);
  }

  UUID startSftpPoll(ScheduledAdmissionAccounting.Trigger trigger) {
    return runs.startScheduled(
        "CTB",
        "ctb-sftp",
        null,
        CLOCK.instant(),
        ScheduledAdmissionAccounting.Schedule.CTB_SFTP,
        trigger);
  }

  void recordSftpAcquired(UUID id) {
    runs.recordFetched(id);
  }

  void recordSftpPollFailure(UUID id, String type) {
    runs.recordFailure(
        id,
        type,
        "SFTP acquisition or processing failed; review retained file runs and transport configuration",
        null,
        CLOCK.instant());
  }

  void recordSftpPollFailure(UUID id, String type, Throwable failure) {
    runs.recordException(id, type, failure, CLOCK.instant());
  }

  void recordSftpPollNote(UUID id, String type, String detail) {
    runs.recordQualification(id, type, detail, CLOCK.instant());
  }

  void recordSftpDeferred(UUID id) {
    jdbcTemplate.update(
        "update ingestion_run set deferred_count=deferred_count+1 where id=? and status='RUNNING'",
        id);
  }

  void recordSftpProcessed(UUID id) {
    jdbcTemplate.update(
        "update ingestion_run set processed_count=processed_count+1 where id=? and status='RUNNING'",
        id);
  }

  public void linkCompanion(UUID rawId, UUID parentRawId) {
    jdbcTemplate.update(
        "insert into ingestion_companion_evidence(raw_id,parent_raw_id) values (?,?)",
        rawId,
        parentRawId);
  }

  void completeSftpPoll(UUID id) {
    runs.completePoll(id, CLOCK.instant());
  }

  static final java.time.Duration MAX_RUN_DURATION = java.time.Duration.ofHours(2);

  private final ScheduledAdmissionAccounting accounting;
  private final IngestionRunService runs;
  private final RawPayloadService payloads;
  private final IngestionRunRepository runRepository;
  private final IngestionFailureRepository failureRepository;
  private final RawRecordRepository rawRecords;
  private final IngestionStageRepository stages;
  private final ConnectorRunner connectorRunner;
  private final Map<String, SourceConnector> connectors;
  private final TransactionTemplate transactionTemplate;
  private final JdbcTemplate jdbcTemplate;

  public IngestionService(
      IngestionRunService runs,
      RawPayloadService payloads,
      IngestionRunRepository runRepository,
      IngestionFailureRepository failureRepository,
      RawRecordRepository rawRecords,
      IngestionStageRepository stages,
      ConnectorRunner connectorRunner,
      List<SourceConnector> connectors,
      PlatformTransactionManager transactionManager,
      JdbcTemplate jdbcTemplate,
      ScheduledAdmissionAccounting accounting) {
    this.accounting = accounting;
    this.runs = runs;
    this.payloads = payloads;
    this.runRepository = runRepository;
    this.failureRepository = failureRepository;
    this.rawRecords = rawRecords;
    this.stages = stages;
    this.connectorRunner = connectorRunner;
    this.transactionTemplate = new TransactionTemplate(transactionManager);
    this.jdbcTemplate = jdbcTemplate;
    this.connectors =
        connectors.stream()
            .collect(
                Collectors.toMap(
                    connector -> connector.sourceSystem().trim().toUpperCase(Locale.ROOT),
                    connector -> connector));
  }

  public IngestionRunSummary runConnector(String source) {
    return runConnector(source, null);
  }

  public IngestionRunSummary runConnector(String source, Consumer<IngestionStatus> onComplete) {
    return runConnector(source, null, onComplete);
  }

  public IngestionRunSummary runConnectorFrom(
      String source, String watermark, Consumer<String> onCompleteStatusName) {
    Consumer<IngestionStatus> onComplete =
        onCompleteStatusName == null
            ? null
            : status -> onCompleteStatusName.accept(status == null ? null : status.name());
    return runConnector(source, watermark, onComplete);
  }

  private IngestionRunSummary runConnector(
      String source, String watermark, Consumer<IngestionStatus> onComplete) {
    return runConnector(source, watermark, onComplete, null, null);
  }

  public IngestionRunSummary runScheduledConnector(
      String source,
      ScheduledAdmissionAccounting.Schedule schedule,
      ScheduledAdmissionAccounting.Trigger trigger) {
    return runScheduledConnector(source, schedule, trigger, null);
  }

  public IngestionRunSummary runScheduledConnector(
      String source,
      ScheduledAdmissionAccounting.Schedule schedule,
      ScheduledAdmissionAccounting.Trigger trigger,
      Consumer<IngestionStatus> onComplete) {
    java.util.Objects.requireNonNull(schedule);
    java.util.Objects.requireNonNull(trigger);
    return runConnector(source, null, onComplete, schedule, trigger);
  }

  IngestionRunSummary runScheduledConnector(
      SourceConnector connector,
      ScheduledAdmissionAccounting.Schedule schedule,
      ScheduledAdmissionAccounting.Trigger trigger) {
    java.util.Objects.requireNonNull(schedule);
    java.util.Objects.requireNonNull(trigger);
    return runConnector(connector, null, null, schedule, trigger);
  }

  private IngestionRunSummary runConnector(
      String source,
      String watermark,
      Consumer<IngestionStatus> onComplete,
      ScheduledAdmissionAccounting.Schedule schedule,
      ScheduledAdmissionAccounting.Trigger trigger) {
    SourceConnector connector = connectors.get(source.trim().toUpperCase(Locale.ROOT));
    if (connector == null) {
      throw new IllegalArgumentException("Unknown source: " + source);
    }
    return runConnector(connector, watermark, onComplete, schedule, trigger);
  }

  private IngestionRunSummary runConnector(
      SourceConnector connector,
      String watermark,
      Consumer<IngestionStatus> onComplete,
      ScheduledAdmissionAccounting.Schedule schedule,
      ScheduledAdmissionAccounting.Trigger trigger) {
    String sourceSystem = connector.sourceSystem();
    return transactionTemplate.execute(
        status -> {
          lockConnector(sourceSystem);
          var active =
              runRepository.findFirstBySourceSystemAndConnectorNameAndStatusOrderByStartedAtAsc(
                  sourceSystem, connector.connectorName(), IngestionStatus.RUNNING);
          if (active.isPresent()
              && active.get().startedAt().isBefore(CLOCK.instant().minus(MAX_RUN_DURATION))) {
            runs.timeOut(active.get().id(), CLOCK.instant());
            active = java.util.Optional.empty();
          }
          if (active.isPresent() && active.get().status() == IngestionStatus.RUNNING) {
            if (onComplete != null) {
              onComplete.accept(null);
            }
            if (schedule != null) accounting.admitted(schedule, trigger, active.get().id(), true);
            return toSummary(active.get());
          }
          UUID runId =
              schedule != null
                  ? connectorRunner.run(connector, watermark, onComplete, schedule, trigger)
                  : onComplete == null
                      ? connectorRunner.run(connector, watermark)
                      : connectorRunner.run(connector, watermark, onComplete);
          return runSummary(runId);
        });
  }

  private void lockConnector(String sourceSystem) {
    jdbcTemplate.execute(
        (Connection con) -> {
          try (PreparedStatement ps =
              con.prepareStatement("SELECT pg_advisory_xact_lock(hashtext(?))")) {
            ps.setString(1, "run:" + sourceSystem);
            ps.execute();
          }
          return null;
        });
  }

  public boolean isRunnable(String source) {
    return connectors.containsKey(source.trim().toUpperCase(Locale.ROOT));
  }

  private IngestionRunSummary runSummary(UUID runId) {
    IngestionRun run =
        runRepository
            .findById(runId)
            .orElseThrow(() -> new IllegalStateException("Run not found: " + runId));
    return toSummary(run);
  }

  @org.springframework.transaction.annotation.Transactional(
      propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
  public UUID ingestPush(
      String sourceSystem,
      String connectorName,
      FetchMethod fetchMethod,
      String contentType,
      byte[] bytes,
      String characterEncoding,
      String fetcherIdentity) {
    return ingestPush(
        sourceSystem,
        connectorName,
        fetchMethod,
        contentType,
        bytes,
        characterEncoding,
        fetcherIdentity,
        null);
  }

  @org.springframework.transaction.annotation.Transactional(
      propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
  public UUID ingestPush(
      String sourceSystem,
      String connectorName,
      FetchMethod fetchMethod,
      String contentType,
      byte[] bytes,
      String characterEncoding,
      String fetcherIdentity,
      String sourceRecordRef) {
    return ingestPush(
        sourceSystem,
        connectorName,
        fetchMethod,
        contentType,
        bytes,
        characterEncoding,
        fetcherIdentity,
        sourceRecordRef,
        false);
  }

  @org.springframework.transaction.annotation.Transactional(
      propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
  public UUID ingestPushForProcessing(
      String sourceSystem,
      String connectorName,
      FetchMethod fetchMethod,
      String contentType,
      byte[] bytes,
      String characterEncoding,
      String fetcherIdentity) {
    return ingestPush(
        sourceSystem,
        connectorName,
        fetchMethod,
        contentType,
        bytes,
        characterEncoding,
        fetcherIdentity,
        null,
        true);
  }

  @org.springframework.transaction.annotation.Transactional(
      propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
  public Optional<UUID> ingestDeliveryForProcessing(
      String sourceSystem,
      String connectorName,
      FetchMethod fetchMethod,
      String contentType,
      byte[] bytes,
      String characterEncoding,
      String fetcherIdentity) {
    UUID[] started = new UUID[1];
    try {
      return transactionTemplate.execute(
          status -> {
            lockDelivery(sourceSystem, connectorName);
            if (redelivered(sourceSystem, connectorName, fetcherIdentity, bytes))
              return Optional.empty();
            started[0] = runs.start(sourceSystem, connectorName, null, CLOCK.instant());
            runs.recordFetched(started[0]);
            return Optional.of(
                payloads.persist(
                    started[0],
                    sourceSystem,
                    fetchMethod,
                    contentType,
                    bytes,
                    characterEncoding,
                    fetcherIdentity,
                    null));
          });
    } catch (RuntimeException e) {
      if (started[0] != null) {
        runs.recordException(started[0], "UNEXPECTED", e, CLOCK.instant());
        IngestionFailureReporter.reportUnexpected(started[0], sourceSystem, e);
        runs.complete(started[0], null, CLOCK.instant());
      }
      throw e;
    }
  }

  private void lockDelivery(String sourceSystem, String connectorName) {
    jdbcTemplate.execute(
        (Connection con) -> {
          try (PreparedStatement ps =
              con.prepareStatement("SELECT pg_advisory_xact_lock(hashtext(?))")) {
            ps.setString(1, "delivery:" + sourceSystem + ":" + connectorName);
            ps.execute();
          }
          return null;
        });
  }

  private boolean redelivered(
      String sourceSystem, String connectorName, String fetcherIdentity, byte[] bytes) {
    return Boolean.TRUE.equals(
        jdbcTemplate.queryForObject(
            """
            select exists(
              select 1 from raw_record raw join ingestion_run run on run.id=raw.ingestion_run_id
              where raw.source_system=? and raw.fetcher_identity=? and run.connector_name=?
                and raw.fetched_at>=? and raw.payload_sha256=? and raw.payload_bytes=?
                and not exists (select 1 from ingestion_stage stage
                  where stage.ingestion_run_id=run.id and stage.outcome='FAILED'))
            """,
            Boolean.class,
            sourceSystem,
            fetcherIdentity,
            connectorName,
            java.sql.Timestamp.from(CLOCK.instant().minus(REDELIVERY_WINDOW)),
            RawPayloadService.sha256Hex(bytes),
            bytes));
  }

  private UUID ingestPush(
      String sourceSystem,
      String connectorName,
      FetchMethod fetchMethod,
      String contentType,
      byte[] bytes,
      String characterEncoding,
      String fetcherIdentity,
      String sourceRecordRef,
      boolean processingRequired) {
    UUID runId = runs.start(sourceSystem, connectorName, null, CLOCK.instant());
    try {
      runs.recordFetched(runId);
      UUID rawId =
          payloads.persist(
              runId,
              sourceSystem,
              fetchMethod,
              contentType,
              bytes,
              characterEncoding,
              fetcherIdentity,
              sourceRecordRef);
      if (!processingRequired && !requiresProcessingStage(sourceRecordRef)) {
        runs.complete(runId, null, CLOCK.instant());
      }
      return rawId;
    } catch (RuntimeException e) {
      runs.recordException(runId, "UNEXPECTED", e, CLOCK.instant());
      IngestionFailureReporter.reportUnexpected(runId, sourceSystem, e);
      runs.complete(runId, null, CLOCK.instant());
      throw e;
    }
  }

  @org.springframework.transaction.annotation.Transactional(
      propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
  public UUID ingestRecoveryReceipt(String kind, String reference, byte[] bytes) {
    if (!java.util.Set.of(
                "lightspeed-history-recovery-batch",
                "lightspeed-history-compensation-intent",
                "lightspeed-history-compensation-result")
            .contains(kind)
        || bytes.length > 512_000
        || reference == null
        || reference.length() > 200)
      throw new IllegalArgumentException("Invalid bounded recovery receipt");
    var run = runRepository.save(IngestionRun.start("LIGHTSPEED", kind, null, CLOCK.instant()));
    runs.recordFetched(run.id());
    UUID raw =
        payloads.persist(
            run.id(),
            "LIGHTSPEED",
            FetchMethod.MANUAL,
            "application/json",
            bytes,
            "UTF-8",
            kind,
            reference);
    runs.complete(run.id(), null, CLOCK.instant());
    return raw;
  }

  public void requireRetainedPayload(UUID rawId, byte[] bytes) {
    if (rawId == null
        || bytes == null
        || !Boolean.TRUE.equals(
            jdbcTemplate.queryForObject(
                "select exists(select 1 from raw_record where id=? and payload_sha256=? and payload_bytes=?)",
                Boolean.class,
                rawId,
                RawPayloadService.sha256Hex(bytes),
                bytes)))
      throw new IllegalArgumentException("Processing bytes must match retained raw evidence");
  }

  public void recordStage(UUID rawId, IngestionStageKind stage, IngestionStageOutcome outcome) {
    recordStage(rawId, stage, outcome, false);
  }

  private void recordStage(
      UUID rawId, IngestionStageKind stage, IngestionStageOutcome outcome, boolean processingPush) {
    if (outcome == IngestionStageOutcome.FAILED) {
      runs.recordFailedStage(rawId, stage, CLOCK.instant(), processingPush, null);
      return;
    }
    RawRecord record =
        rawRecords
            .findById(rawId)
            .orElseThrow(() -> new IllegalArgumentException("Unknown raw record " + rawId));
    stages.save(
        IngestionStage.create(
            record.ingestionRunId(),
            record.sourceSystem(),
            record.fetcherIdentity(),
            stage,
            outcome,
            CLOCK.instant()));
    if (requiresProcessingStage(record.sourceRecordRef())
        && (outcome == IngestionStageOutcome.FAILED
            || stage == IngestionStageKind.CANONICALIZED
            || stage == IngestionStageKind.ENRICHED)) {
      runs.complete(record.ingestionRunId(), null, CLOCK.instant());
    }
  }

  public void recordProcessingStage(
      UUID rawId, IngestionStageKind stage, IngestionStageOutcome outcome) {
    recordStage(rawId, stage, outcome, true);
    if (outcome != IngestionStageOutcome.FAILED
        && (stage == IngestionStageKind.CANONICALIZED || stage == IngestionStageKind.ENRICHED)) {
      RawRecord record = rawRecords.findById(rawId).orElseThrow();
      runs.complete(record.ingestionRunId(), null, CLOCK.instant());
    }
  }

  public void recordProcessingStage(
      UUID rawId, IngestionStageKind stage, IngestionStageOutcome outcome, Throwable failure) {
    if (outcome != IngestionStageOutcome.FAILED)
      throw new IllegalArgumentException("Failure diagnostics require a failed stage");
    runs.recordFailedStage(rawId, stage, CLOCK.instant(), true, failure);
  }

  static boolean requiresProcessingStage(String reference) {
    return reference != null
        && (reference.startsWith("sftp:") || reference.startsWith("lightspeed-history:"));
  }

  public void recordQualification(UUID rawId, String type, String detail) {
    RawRecord record =
        rawRecords
            .findById(rawId)
            .orElseThrow(() -> new IllegalArgumentException("Unknown raw record " + rawId));
    runs.recordQualification(record.ingestionRunId(), type, detail, CLOCK.instant());
  }

  public List<IngestionRunSummary> latestRunPerSource() {
    return runRepository.latestPerSource().stream().map(this::toSummary).toList();
  }

  public List<IngestionRunSummary> latestRunPerConnector() {
    return runRepository.latestPerConnector().stream().map(this::toSummary).toList();
  }

  public List<IngestionRunSummary> outstandingSftpRuns() {
    return runRepository.outstandingSftpRuns().stream()
        .map(
            run -> {
              var summary = toSummary(run);
              var hold = latestEntry(run, true);
              boolean preferHold =
                  hold != null
                      && (summary.failure() == null
                          || summary.failure().type().equals("PROCESSING_CANONICALIZED_FAILED"));
              return !preferHold
                  ? summary
                  : new IngestionRunSummary(
                      summary.sourceSystem(),
                      summary.connectorName(),
                      summary.status(),
                      summary.startedAt(),
                      summary.failureSummary(),
                      hold,
                      summary.evidence());
            })
        .toList();
  }

  public List<ConnectorHealth> latestConnectorHealth() {
    return runRepository.latestPerConnector().stream()
        .filter(r -> !isCompanion(r.sourceSystem(), r.connectorName()))
        .map(
            r ->
                new ConnectorHealth(
                    r.sourceSystem(), r.connectorName(), r.startedAt(), r.status().name()))
        .toList();
  }

  public List<IngestionRunSummary> connectorHealthRuns() {
    Map<ConnectorKey, UnresolvedConnectorFailures> incidents = new LinkedHashMap<>();
    runRepository
        .unresolvedNonSftpFailures()
        .forEach(
            e -> incidents.put(new ConnectorKey(e.getSourceSystem(), e.getConnectorName()), e));
    var held = outstandingSftpRuns();
    return runRepository.latestPerConnector().stream()
        .filter(r -> !isCompanion(r.sourceSystem(), r.connectorName()))
        .map(
            r -> {
              var summary = toSummary(r);
              var failures = failureRepository.findByIngestionRunIdOrderByOccurredAtAsc(r.id());
              var qualifications =
                  failures.stream()
                      .filter(IngestionFailure::note)
                      .map(f -> FailureDetail.of(f, r.connectorName(), null))
                      .toList();
              var incident = incidents.get(new ConnectorKey(r.sourceSystem(), r.connectorName()));
              var deliveries =
                  held.stream()
                      .filter(
                          h ->
                              h.sourceSystem().equals(r.sourceSystem())
                                  && h.connectorName().equals(r.connectorName()))
                      .map(
                          h ->
                              new IngestionRunSummary.HeldDelivery(
                                  h.evidence().runId(), h.failure()))
                      .toList();
              return new IngestionRunSummary(
                  r.sourceSystem(),
                  r.connectorName(),
                  summary.status(),
                  r.startedAt(),
                  summary.failureSummary(),
                  summary.failure(),
                  new IngestionRunSummary.HealthEvidence(
                      r.id(),
                      r.status().name(),
                      qualifications,
                      incident == null ? 0 : incident.getUnresolvedRunCount(),
                      incident == null ? null : incident.getOldestRunId(),
                      incident == null ? null : incident.getOldestFailureAt(),
                      deliveries));
            })
        .toList();
  }

  private static boolean isCompanion(String source, String connector) {
    return source.equals("LIGHTSPEED")
        && (connector.equals("lightspeed-receipt-mapping-scope")
            || connector.equals("lightspeed-sales-feed-scope"));
  }

  public RetainedFailureEvidence.Page retainedFailureEvidence(
      String source, String connector, int page) {
    if (page < 0 || page > 100000)
      throw new IllegalArgumentException("Failure-evidence page must be between 0 and 100000");
    if (source != null && !source.matches("[A-Z][A-Z0-9_]{0,63}"))
      throw new IllegalArgumentException("Invalid source filter");
    if (connector != null && !connector.matches("[A-Za-z0-9][A-Za-z0-9._-]{0,127}"))
      throw new IllegalArgumentException("Invalid connector filter");
    var rows = runRepository.retainedFailureEvidence(source, connector, page * 25);
    var items =
        rows.stream()
            .limit(25)
            .map(
                row ->
                    new RetainedFailureEvidence(
                        row.getRunId(),
                        row.getSource(),
                        row.getConnectorName(),
                        row.getStatus(),
                        row.getStartedAt(),
                        row.getCompletedAt(),
                        IngestionDiagnostics.historicalType(row.getFailureType()),
                        row.getFailureAt(),
                        row.getFailureCount(),
                        "UNKNOWN",
                        failureRepository
                            .findByIngestionRunIdOrderByOccurredAtAsc(row.getRunId())
                            .stream()
                            .flatMap(f -> f.failureScopes().stream())
                            .limit(100)
                            .map(
                                scope ->
                                    new com.goldys.platform.ingestion.port.ConnectorFailureScope(
                                        scope.scope(),
                                        IngestionDiagnostics.historicalType(scope.failureType()),
                                        scope.retainedRawIds()))
                            .toList(),
                        failureRepository
                            .findByIngestionRunIdOrderByOccurredAtAsc(row.getRunId())
                            .stream()
                            .mapToLong(f -> f.failureScopes().size())
                            .sum()))
            .toList();
    return new RetainedFailureEvidence.Page(items, rows.size() > 25);
  }

  private record ConnectorKey(String source, String connector) {}

  private IngestionRunSummary toSummary(IngestionRun run) {
    return new IngestionRunSummary(
        run.sourceSystem(),
        run.connectorName(),
        run.status().name(),
        run.startedAt(),
        run.failureSummary(),
        latestEntry(run, false),
        new IngestionRunSummary.HealthEvidence(
            run.id(), run.status().name(), List.of(), 0, null, null, List.of()));
  }

  private FailureDetail latestEntry(IngestionRun run, boolean note) {
    IngestionFailure latest =
        failureRepository.findByIngestionRunIdOrderByOccurredAtAsc(run.id()).stream()
            .filter(f -> f.note() == note)
            .reduce((a, b) -> b)
            .orElse(null);
    if (latest == null) return null;
    return FailureDetail.of(latest, run.connectorName(), latest.stackTrace());
  }

  public IngestionHealth health() {
    long completed = 0;
    long clean = 0;
    long failed = 0;
    for (StatusCount statusCount :
        runRepository.statusCountsExcludingConnector(PDF_ENRICHMENT_CONNECTOR)) {
      if (statusCount.status() != IngestionStatus.RUNNING) {
        completed += statusCount.count();
      }
      if (statusCount.status() == IngestionStatus.SUCCESS
          || statusCount.status() == IngestionStatus.NO_NEW_DATA) {
        clean += statusCount.count();
      }
      if (statusCount.status() == IngestionStatus.FAILED
          || statusCount.status() == IngestionStatus.PARTIAL) {
        failed += statusCount.count();
      }
    }

    Integer completeness = null;
    if (completed > 0) {
      completeness = (int) Math.round(100.0 * clean / completed);
    }

    String timeToDetect = null;
    if (failed > 0) {
      Double seconds = runRepository.avgFailedDurationSeconds();
      if (seconds != null) {
        timeToDetect = formatDuration(Duration.ofMillis((long) (seconds * 1000))) + " avg";
      }
    }

    return new IngestionHealth(completeness, timeToDetect);
  }

  public List<IngestionActivityPoint> activity(int days) {
    if (days < 1) {
      return List.of();
    }
    LocalDate today = CLOCK.instant().atZone(ZoneOffset.UTC).toLocalDate();
    return activity(today.minusDays(days - 1L), today);
  }

  public List<IngestionActivityPoint> activity(LocalDate from, LocalDate to) {
    if (from.isAfter(to)) {
      return List.of();
    }
    Instant windowStart = from.atStartOfDay(ZoneOffset.UTC).toInstant();
    return activityWindow(runRepository.findByStartedAtGreaterThanEqual(windowStart), from, to);
  }

  static List<IngestionActivityPoint> activityWindow(
      List<IngestionRun> runs, LocalDate from, LocalDate to) {
    Map<LocalDate, int[]> buckets = new LinkedHashMap<>();
    for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
      buckets.put(d, new int[2]);
    }

    for (IngestionRun run : runs) {
      if (run.status() == IngestionStatus.RUNNING) {
        continue;
      }
      int[] bucket = buckets.get(run.startedAt().atZone(ZoneOffset.UTC).toLocalDate());
      if (bucket == null) {
        continue;
      }
      if (run.status() == IngestionStatus.SUCCESS || run.status() == IngestionStatus.NO_NEW_DATA) {
        bucket[0]++;
      } else {
        bucket[1]++;
      }
    }

    List<IngestionActivityPoint> points = new ArrayList<>(buckets.size());
    buckets.forEach(
        (day, counts) ->
            points.add(new IngestionActivityPoint(day.toString(), counts[0], counts[1])));
    return points;
  }

  private static String formatDuration(Duration d) {
    long seconds = d.toSeconds();
    if (seconds < 60) {
      return seconds + "s";
    }
    long minutes = seconds / 60;
    if (minutes < 60) {
      return minutes + "m";
    }
    long hours = minutes / 60;
    long remMinutes = minutes % 60;
    if (hours < 24) {
      return remMinutes == 0 ? hours + "h" : hours + "h " + remMinutes + "m";
    }
    long days = hours / 24;
    long remHours = hours % 24;
    return remHours == 0 ? days + "d" : days + "d " + remHours + "h";
  }
}
