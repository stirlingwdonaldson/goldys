package com.goldys.platform.ingestion;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class SftpDeliveryRecovery {
  private static final org.slf4j.Logger log =
      org.slf4j.LoggerFactory.getLogger(SftpDeliveryRecovery.class);
  static final String INVOICE_WITHHELD = "INVOICE_WITHHELD";
  private static final String ACKNOWLEDGEABLE_HOLD =
      """
      delivery.state='HELD' and delivery.failure_type='INVOICE_WITHHELD' and not delivery.manual_authorized
      and delivery.raw_id is not null
      and exists(select 1 from ingestion_failure hold where hold.ingestion_run_id=delivery.child_run_id
        and hold.failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD'))
      and not exists(select 1 from ingestion_failure other where other.ingestion_run_id=delivery.child_run_id
        and other.failure_type not in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD','PROCESSING_CANONICALIZED_FAILED'))
      and not exists(select 1 from sftp_delivery_attempt failed where failed.delivery_id=delivery.id
        and failed.phase='PROCESS' and failed.outcome is distinct from 'HELD'
        and failed.ordinal=(select max(latest.ordinal) from sftp_delivery_attempt latest
          where latest.delivery_id=delivery.id and latest.phase='PROCESS'))
      """;
  private final JdbcTemplate jdbc;
  private final IngestionService ingestion;
  private final TransactionTemplate transactions;
  private final Clock clock;

  @org.springframework.beans.factory.annotation.Autowired
  public SftpDeliveryRecovery(
      JdbcTemplate jdbc, IngestionService ingestion, PlatformTransactionManager manager) {
    this(jdbc, ingestion, manager, Clock.systemUTC());
  }

  SftpDeliveryRecovery(
      JdbcTemplate jdbc,
      IngestionService ingestion,
      PlatformTransactionManager manager,
      Clock clock) {
    this.jdbc = jdbc;
    this.ingestion = ingestion;
    this.transactions = new TransactionTemplate(manager);
    this.clock = clock;
  }

  public Outcome processDelivery(
      UUID pollId,
      String deliveryRef,
      boolean csv,
      byte[] bytes,
      Function<RetainedDelivery, ProcessingResult> processor,
      Runnable acknowledge) {
    Claim claim = transactions.execute(status -> admit(pollId, deliveryRef, csv, bytes));
    if (claim == null) return Outcome.DEFERRED;
    if (claim.acknowledgement()) return acknowledge(claim, acknowledge);
    try {
      UUID raw =
          ingestion.ingestPush(
              "CTB",
              csv ? "ctb-invoices" : "ctb-invoice-pdf",
              FetchMethod.FILE_EXPORT,
              csv ? "text/csv" : "application/pdf",
              bytes,
              csv ? "UTF-8" : null,
              csv ? "ctb-invoices" : "ctb-sftp",
              deliveryRef);
      UUID run =
          jdbc.queryForObject(
              "select ingestion_run_id from raw_record where id=?", UUID.class, raw);
      transactions.executeWithoutResult(
          status -> {
            jdbc.update(
                "update sftp_delivery_recovery set raw_id=?,child_run_id=?,original_raw_id=coalesce(original_raw_id,?),original_run_id=coalesce(original_run_id,?) where id=?",
                raw,
                run,
                raw,
                run,
                claim.deliveryId());
            jdbc.update(
                "update sftp_delivery_attempt set raw_id=?,child_run_id=? where id=?",
                raw,
                run,
                claim.attemptId());
          });
      ProcessingResult result =
          processor.apply(
              new RetainedDelivery(
                  claim.attemptId(),
                  raw,
                  run,
                  hold ->
                      transactions.executeWithoutResult(
                          status -> recordHold(claim.attemptId(), hold))));
      try {
        transactions.executeWithoutResult(status -> finishProcessing(claim, result));
      } catch (RuntimeException uncertainCompletion) {
        log.warn(
            "SFTP delivery {} completion is uncertain: {}",
            claim.deliveryId(),
            IngestionDiagnostics.cause(uncertainCompletion));
        return Outcome.FAILED;
      }
      if (result.failureType() != null && !result.failureType().equals(INVOICE_WITHHELD))
        return Outcome.HELD;
    } catch (RuntimeException failure) {
      finishFailure(claim, failure);
      return Outcome.FAILED;
    }
    Claim ack = transactions.execute(status -> admit(pollId, deliveryRef, csv, bytes));
    return ack == null ? Outcome.DEFERRED : acknowledge(ack, acknowledge);
  }

  private Claim admit(UUID poll, String ref, boolean csv, byte[] bytes) {
    String kind = csv ? "CSV" : "PDF";
    String digest = RawPayloadService.sha256Hex(bytes);
    int inserted =
        jdbc.update(
            """
        insert into sftp_delivery_recovery(id,source_system,processing_kind,delivery_ref,payload_sha256,state)
        values (?,'CTB',?,?,?,'READY') on conflict do nothing
        """,
            UUID.randomUUID(),
            kind,
            ref,
            digest);
    if (inserted == 1)
      jdbc.update(
          """
        update sftp_delivery_recovery delivery set state='HELD',failure_type='INVOICE_WITHHELD',
        raw_id=original.id,child_run_id=original.ingestion_run_id,original_raw_id=original.id,original_run_id=original.ingestion_run_id,version=version+1
        from raw_record original
        where delivery.state='READY' and delivery.attempt_count=0 and delivery.source_system='CTB'
          and delivery.processing_kind=? and delivery.delivery_ref=? and delivery.payload_sha256=?
          and original.source_system='CTB' and original.source_record_ref=delivery.delivery_ref
          and original.id=(select candidate.id from raw_record candidate
            where candidate.source_system='CTB' and candidate.source_record_ref=delivery.delivery_ref
              and candidate.payload_sha256=delivery.payload_sha256 and candidate.fetcher_identity='ctb-invoices'
              and exists(select 1 from ingestion_failure f where f.ingestion_run_id=candidate.ingestion_run_id
                and f.failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD'))
            order by candidate.fetched_at,candidate.id limit 1)
          and original.payload_sha256=delivery.payload_sha256 and original.fetcher_identity='ctb-invoices'
          and exists(select 1 from ingestion_failure failure where failure.ingestion_run_id=original.ingestion_run_id
            and failure.failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD'))
          and not exists(select 1 from ingestion_incident_resolution resolution where resolution.failed_run_id=original.ingestion_run_id)
          and not exists(select 1 from raw_record newer join ingestion_run success on success.id=newer.ingestion_run_id
            where newer.source_system=original.source_system and newer.source_record_ref=original.source_record_ref
              and newer.payload_sha256=original.payload_sha256 and newer.fetched_at>original.fetched_at
              and success.status='SUCCESS'
              and not exists(select 1 from ingestion_failure hold where hold.ingestion_run_id=success.id
                and hold.failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD')))
        """,
          kind,
          ref,
          digest);
    DeliveryEvidence row =
        jdbc.query(
                """
        select * from sftp_delivery_recovery where source_system='CTB' and processing_kind=?
        and delivery_ref=? and payload_sha256=? for update
        """,
                (rs, n) -> read(rs),
                kind,
                ref,
                digest)
            .getFirst();
    if (row.state().equals("HELD")
        && INVOICE_WITHHELD.equals(row.failureType())
        && jdbc.update(
                "update sftp_delivery_recovery delivery set state='ACK_PENDING',processing_complete=true,version=version+1 where delivery.id=? and "
                    + ACKNOWLEDGEABLE_HOLD,
                row.id())
            == 1) return admit(poll, ref, csv, bytes);
    boolean ack =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select processing_complete from sftp_delivery_recovery where id=?",
                Boolean.class,
                row.id()));
    if (!row.state().equals("READY")
        && !row.state().equals("DEFERRED")
        && !row.state().equals("ACK_PENDING")
        && !row.manualAuthorized()) return null;
    if (row.state().equals("PROCESSING")
        || row.state().equals("ACKNOWLEDGING")
        || row.state().equals("COMPLETE")) return null;
    if (!row.manualAuthorized()
        && row.nextEligibleAt() != null
        && row.nextEligibleAt().isAfter(clock.instant())) return null;
    int retries = row.automaticRetries();
    if (!row.manualAuthorized()
        && !row.state().equals("READY")
        && !(ack && (row.failureType() == null || row.failureType().equals(INVOICE_WITHHELD)))) {
      if (retries >= 3) {
        jdbc.update(
            "update sftp_delivery_recovery set state='EXHAUSTED',version=version+1 where id=?",
            row.id());
        return null;
      }
      retries++;
    }
    UUID attempt = UUID.randomUUID();
    jdbc.update(
        """
        update sftp_delivery_recovery set state=?,version=version+1,attempt_count=attempt_count+1,
        automatic_retries=?,manual_authorized=false,next_eligible_at=null where id=?
        """,
        ack ? "ACKNOWLEDGING" : "PROCESSING",
        retries,
        row.id());
    jdbc.update(
        """
        insert into sftp_delivery_attempt(id,delivery_id,parent_poll_run_id,ordinal,manual,phase,started_at)
        values (?,?,?,?,?,?,?)
        """,
        attempt,
        row.id(),
        poll,
        row.attemptCount() + 1,
        row.manualAuthorized(),
        ack ? "ACK" : "PROCESS",
        java.sql.Timestamp.from(clock.instant()));
    return new Claim(row.id(), attempt, ack);
  }

  private void recordHold(UUID attempt, OccurrenceHold hold) {
    jdbc.update(
        "insert into sftp_delivery_occurrence_hold(attempt_id,export_position,line_count,failure_type) values (?,?,?,?) on conflict do nothing",
        attempt,
        hold.exportPosition(),
        hold.lineCount(),
        hold.failureType());
  }

  private void finishProcessing(Claim claim, ProcessingResult result) {
    for (OccurrenceHold hold : result.holds()) recordHold(claim.attemptId(), hold);
    jdbc.update(
        """
        update sftp_delivery_attempt set outcome=?,failure_type=?,accepted_invoices=?,held_invoices=?,
        accepted_lines=?,held_lines=?,completed_at=? where id=?
        """,
        result.failureType() == null ? "SUCCESS" : "HELD",
        result.failureType(),
        result.acceptedInvoices(),
        result.holds().size(),
        result.acceptedLines(),
        result.holds().stream().mapToInt(OccurrenceHold::lineCount).sum(),
        java.sql.Timestamp.from(clock.instant()),
        claim.attemptId());
    jdbc.update(
        """
        update sftp_delivery_recovery set state=?,failure_type=?,processing_complete=?,automatic_retries=0,version=version+1 where id=?
        """,
        processed(result) ? "ACK_PENDING" : "HELD",
        result.failureType(),
        processed(result),
        claim.deliveryId());
  }

  private static boolean processed(ProcessingResult result) {
    return result.failureType() == null || result.failureType().equals(INVOICE_WITHHELD);
  }

  private Outcome acknowledge(Claim claim, Runnable acknowledge) {
    try {
      acknowledge.run();
      transactions.executeWithoutResult(
          status -> {
            jdbc.update(
                "update sftp_delivery_attempt set outcome='SUCCESS',completed_at=? where id=?",
                java.sql.Timestamp.from(clock.instant()),
                claim.attemptId());
            jdbc.update(
                """
                update sftp_delivery_recovery delivery set state='COMPLETE',version=version+1,
                failure_type=case when exists(select 1 from sftp_delivery_occurrence_hold hold
                    join sftp_delivery_attempt attempt on attempt.id=hold.attempt_id where attempt.delivery_id=delivery.id)
                  or exists(select 1 from ingestion_failure hold where hold.ingestion_run_id=delivery.child_run_id
                    and hold.failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD'))
                  then 'INVOICE_WITHHELD' end
                where id=?
                """,
                claim.deliveryId());
          });
      return Outcome.COMPLETE;
    } catch (RuntimeException failure) {
      finishFailure(claim, failure);
      return Outcome.FAILED;
    }
  }

  private void finishFailure(Claim claim, RuntimeException failure) {
    log.warn(
        "SFTP delivery {} attempt {} failed: {}",
        claim.deliveryId(),
        claim.attemptId(),
        IngestionDiagnostics.cause(failure));
    boolean transientFailure = transientFailure(failure);
    Duration retryAfter = retryAfter(failure);
    List<OccurrenceHold> knownHolds = knownHolds(failure);
    transactions.executeWithoutResult(
        status -> {
          int retries =
              jdbc.queryForObject(
                  "select automatic_retries from sftp_delivery_recovery where id=? for update",
                  Integer.class,
                  claim.deliveryId());
          for (OccurrenceHold hold : knownHolds) recordHold(claim.attemptId(), hold);
          boolean permanentHold =
              !claim.acknowledgement()
                  && (!knownHolds.isEmpty()
                      || Boolean.TRUE.equals(
                          jdbc.queryForObject(
                              "select exists(select 1 from sftp_delivery_recovery delivery join ingestion_failure failure on failure.ingestion_run_id=delivery.child_run_id where delivery.id=? and failure.failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD')) or exists(select 1 from sftp_delivery_occurrence_hold where attempt_id=?)",
                              Boolean.class,
                              claim.deliveryId(),
                              claim.attemptId())));
          String type =
              permanentHold
                  ? "INVOICE_WITHHELD"
                  : transientFailure ? "TRANSIENT_EXECUTION_FAILURE" : "PROCESSING_REQUIRES_REVIEW";
          String state =
              !permanentHold && transientFailure
                  ? (retries >= 3
                      ? "EXHAUSTED"
                      : claim.acknowledgement() ? "ACK_PENDING" : "DEFERRED")
                  : "HELD";
          Instant due =
              !permanentHold && transientFailure && retries < 3
                  ? clock
                      .instant()
                      .plus(delay(retries).compareTo(retryAfter) >= 0 ? delay(retries) : retryAfter)
                  : null;
          jdbc.update(
              "update sftp_delivery_attempt set outcome='FAILED',failure_type=?,failure_detail=?,completed_at=? where id=?",
              type,
              IngestionDiagnostics.cause(failure),
              java.sql.Timestamp.from(clock.instant()),
              claim.attemptId());
          jdbc.update(
              "update sftp_delivery_recovery set state=?,failure_type=?,next_eligible_at=?,version=version+1 where id=?",
              state,
              type,
              due == null ? null : java.sql.Timestamp.from(due),
              claim.deliveryId());
        });
  }

  private static Duration delay(int retries) {
    return Duration.ofMinutes(retries == 0 ? 1 : retries == 1 ? 5 : 30);
  }

  private static List<OccurrenceHold> knownHolds(Throwable failure) {
    var holds = new java.util.LinkedHashMap<Integer, OccurrenceHold>();
    var seen =
        java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<Throwable, Boolean>());
    for (Throwable cause = failure; cause != null && seen.add(cause); cause = cause.getCause())
      if (cause instanceof PermanentOccurrenceHoldException withheld)
        for (var occurrence : withheld.occurrences())
          holds.putIfAbsent(
              occurrence.exportPosition(),
              new OccurrenceHold(
                  occurrence.exportPosition(), occurrence.lineCount(), occurrence.failureType()));
    return List.copyOf(holds.values());
  }

  private static Duration retryAfter(Throwable failure) {
    Duration delay = Duration.ZERO;
    var seen =
        java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<Throwable, Boolean>());
    for (Throwable cause = failure; cause != null && seen.add(cause); cause = cause.getCause())
      if (cause instanceof RetryableFailure supplied && supplied.retryAfter().compareTo(delay) > 0)
        delay = supplied.retryAfter();
    return delay;
  }

  private static boolean transientFailure(Throwable failure) {
    var seen =
        java.util.Collections.newSetFromMap(new java.util.IdentityHashMap<Throwable, Boolean>());
    for (Throwable cause = failure; cause != null && seen.add(cause); cause = cause.getCause())
      if (cause instanceof RetryableFailure
          || cause instanceof TransientDataAccessException
          || cause instanceof java.net.SocketTimeoutException
          || cause instanceof java.net.ConnectException) return true;
    return false;
  }

  public boolean parkedWithoutRetry(String deliveryRef, long size) {
    if (size < 0) return false;
    String sql =
        """
        select delivery.state in ('HELD','EXHAUSTED') and not delivery.manual_authorized
          and raw.payload_byte_length=? and not (%s)
        from sftp_delivery_recovery delivery join raw_record raw on raw.id=delivery.raw_id
        where delivery.source_system='CTB' and delivery.delivery_ref=?
        order by (select max(attempt.started_at) from sftp_delivery_attempt attempt
          where attempt.delivery_id=delivery.id) desc nulls last, delivery.id
        limit 1
        """
            .formatted(ACKNOWLEDGEABLE_HOLD);
    return jdbc.query(sql, (rs, n) -> rs.getBoolean(1), size, deliveryRef).stream()
        .findFirst()
        .orElse(false);
  }

  public void authorizeRetry(UUID actor, UUID delivery, long expectedVersion, String reason) {
    if (actor == null
        || delivery == null
        || expectedVersion < 0
        || reason == null
        || reason.isBlank()
        || reason.length() > 1000)
      throw new IllegalArgumentException(
          "Exact delivery, version, actor and bounded reason required");
    transactions.executeWithoutResult(
        status -> {
          int changed =
              jdbc.update(
                  """
          update sftp_delivery_recovery set manual_authorized=true,version=version+1
          where id=? and version=? and state in ('HELD','EXHAUSTED','DEFERRED') and not manual_authorized
          """,
                  delivery,
                  expectedVersion);
          if (changed != 1)
            throw new IllegalArgumentException(
                "Delivery is stale, already authorized, complete or still in flight");
          jdbc.update(
              "insert into sftp_delivery_retry_authorization(id,delivery_id,expected_version,actor_id,reason,created_at) values (?,?,?,?,?,?)",
              UUID.randomUUID(),
              delivery,
              expectedVersion,
              actor,
              reason.trim(),
              java.sql.Timestamp.from(clock.instant()));
        });
  }

  public List<DeliveryEvidence> evidence(int page) {
    if (page < 0 || page > 100000) throw new IllegalArgumentException("Invalid delivery page");
    return jdbc.query(
        "select * from sftp_delivery_recovery order by id limit 25 offset ?",
        (rs, n) -> read(rs),
        page * 25);
  }

  public DeliveryDetail detail(UUID deliveryId) {
    if (deliveryId == null) throw new IllegalArgumentException("Delivery required");
    var deliveries =
        jdbc.query(
            "select * from sftp_delivery_recovery where id=?", (rs, n) -> read(rs), deliveryId);
    if (deliveries.isEmpty()) throw new IllegalArgumentException("Unknown delivery");
    var attempts =
        jdbc.query(
            "select * from sftp_delivery_attempt where delivery_id=? order by ordinal limit 101",
            (rs, n) ->
                new AttemptEvidence(
                    rs.getObject("id", UUID.class),
                    rs.getObject("parent_poll_run_id", UUID.class),
                    rs.getObject("child_run_id", UUID.class),
                    rs.getObject("raw_id", UUID.class),
                    rs.getInt("ordinal"),
                    rs.getBoolean("manual"),
                    rs.getString("phase"),
                    rs.getString("outcome"),
                    rs.getString("failure_type"),
                    rs.getObject("accepted_invoices", Integer.class),
                    rs.getObject("held_invoices", Integer.class),
                    rs.getObject("accepted_lines", Integer.class),
                    rs.getObject("held_lines", Integer.class)),
            deliveryId);
    var holds =
        jdbc.query(
            "select hold.* from sftp_delivery_occurrence_hold hold join sftp_delivery_attempt attempt on attempt.id=hold.attempt_id where attempt.delivery_id=? order by attempt.ordinal,hold.export_position limit 101",
            (rs, n) ->
                new HoldEvidence(
                    rs.getObject("attempt_id", UUID.class),
                    rs.getInt("export_position"),
                    rs.getInt("line_count"),
                    rs.getString("failure_type")),
            deliveryId);
    var authorizations =
        jdbc.query(
            "select * from sftp_delivery_retry_authorization where delivery_id=? order by created_at,id limit 101",
            (rs, n) ->
                new AuthorizationEvidence(
                    rs.getObject("id", UUID.class),
                    rs.getLong("expected_version"),
                    rs.getObject("actor_id", UUID.class),
                    rs.getString("reason"),
                    rs.getTimestamp("created_at").toInstant()),
            deliveryId);
    return new DeliveryDetail(
        deliveries.getFirst(),
        attempts.stream().limit(100).toList(),
        holds.stream().limit(100).toList(),
        authorizations.stream().limit(100).toList(),
        attempts.size() > 100,
        holds.size() > 100,
        authorizations.size() > 100);
  }

  public record DeliveryDetail(
      DeliveryEvidence delivery,
      List<AttemptEvidence> attempts,
      List<HoldEvidence> holds,
      List<AuthorizationEvidence> authorizations,
      boolean moreAttempts,
      boolean moreHolds,
      boolean moreAuthorizations) {}

  public record AttemptEvidence(
      UUID id,
      UUID parentPollRunId,
      UUID childRunId,
      UUID rawId,
      int ordinal,
      boolean manual,
      String phase,
      String outcome,
      String failureType,
      Integer acceptedInvoices,
      Integer heldInvoices,
      Integer acceptedLines,
      Integer heldLines) {}

  public record HoldEvidence(
      UUID attemptId, int exportPosition, int lineCount, String failureType) {}

  public record AuthorizationEvidence(
      UUID id, long expectedVersion, UUID actorId, String reason, Instant createdAt) {}

  private static DeliveryEvidence read(java.sql.ResultSet rs) throws java.sql.SQLException {
    return new DeliveryEvidence(
        rs.getObject("id", UUID.class),
        rs.getString("source_system"),
        rs.getString("processing_kind"),
        rs.getString("delivery_ref"),
        rs.getString("payload_sha256"),
        rs.getString("state"),
        rs.getLong("version"),
        rs.getInt("attempt_count"),
        rs.getInt("automatic_retries"),
        rs.getTimestamp("next_eligible_at") == null
            ? null
            : rs.getTimestamp("next_eligible_at").toInstant(),
        rs.getString("failure_type"),
        rs.getObject("raw_id", UUID.class),
        rs.getObject("child_run_id", UUID.class),
        rs.getBoolean("manual_authorized"),
        rs.getObject("original_raw_id", UUID.class),
        rs.getObject("original_run_id", UUID.class));
  }

  public static final class RetryableFailure extends RuntimeException {
    private final Duration retryAfter;

    public RetryableFailure(Duration retryAfter, Throwable cause) {
      super("Transient source failure", cause);
      if (retryAfter == null || retryAfter.isNegative())
        throw new IllegalArgumentException("Nonnegative retry delay required");
      this.retryAfter = retryAfter;
    }

    public Duration retryAfter() {
      return retryAfter;
    }
  }

  private record Claim(UUID deliveryId, UUID attemptId, boolean acknowledgement) {}

  public enum Outcome {
    COMPLETE,
    HELD,
    DEFERRED,
    FAILED
  }

  public record RetainedDelivery(
      UUID attemptId,
      UUID rawId,
      UUID childRunId,
      java.util.function.Consumer<OccurrenceHold> recordHold) {}

  public record OccurrenceHold(int exportPosition, int lineCount, String failureType) {}

  public record ProcessingResult(
      int acceptedInvoices, int acceptedLines, List<OccurrenceHold> holds, String failureType) {
    public ProcessingResult {
      holds = List.copyOf(holds);
    }
  }

  public record DeliveryEvidence(
      UUID id,
      String source,
      String processingKind,
      String deliveryRef,
      String digest,
      String state,
      long version,
      int attemptCount,
      int automaticRetries,
      Instant nextEligibleAt,
      String failureType,
      UUID rawId,
      UUID childRunId,
      boolean manualAuthorized,
      UUID originalRawId,
      UUID originalRunId) {}
}
