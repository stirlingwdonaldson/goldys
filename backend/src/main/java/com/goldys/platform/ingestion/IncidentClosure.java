package com.goldys.platform.ingestion;

import com.goldys.platform.ingestion.port.SourceConnector;
import java.sql.Connection;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
class IncidentClosure {
  static final String BYTE_IDENTITY = "BYTE_IDENTITY";
  static final String COVERAGE = "COVERAGE";

  private static final String RECOVERY_CANDIDATES =
      """
        with recovery as materialized (
          select run.id,run.source_system,run.connector_name,run.started_at,raw.id raw_id,
            raw.fetcher_identity,raw.payload_sha256,raw.payload_byte_length
          from ingestion_run run join raw_record raw on raw.ingestion_run_id=run.id
          where run.status in ('SUCCESS','PARTIAL') and run.completed_at is not null
            and (select count(*) from raw_record where ingestion_run_id=run.id)=1
            and not exists (select 1 from ingestion_failure where ingestion_run_id=run.id
              and failure_type not in ('SALE_ITEM_METADATA_UNOBSERVED','RECEIPT_EVIDENCE_UNVERIFIED'))
            and not exists (select 1 from ingestion_stage where ingestion_run_id=run.id and outcome='FAILED')
            and exists (select 1 from ingestion_stage where ingestion_run_id=run.id
              and stage in ('CANONICALIZED','ENRICHED') and outcome='SUCCESS'))
        select success.id recovery_run_id,original.id failed_raw_id,recovered.id recovery_raw_id,
          failed.id failed_run_id
        from ingestion_run failed join raw_record original on original.ingestion_run_id=failed.id
        join recovery success on success.source_system=failed.source_system
          and success.connector_name=failed.connector_name and success.started_at>failed.started_at
          and success.fetcher_identity=original.fetcher_identity
          and success.payload_sha256=original.payload_sha256
          and success.payload_byte_length=original.payload_byte_length
        join raw_record recovered on recovered.id=success.raw_id
        where (select count(*) from raw_record where ingestion_run_id=failed.id)=1
          and exists (select 1 from ingestion_failure where ingestion_run_id=failed.id
            and failure_type in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED',
              'INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD'))
          and (failed.status in ('FAILED','PARTIAL') or exists (select 1 from ingestion_failure where ingestion_run_id=failed.id
            and failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD')))
          and not exists (select 1 from ingestion_failure where ingestion_run_id=failed.id
            and failure_type not in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED',
              'INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD','SALE_ITEM_METADATA_UNOBSERVED','RECEIPT_EVIDENCE_UNVERIFIED'))
          and not exists (
            select 1 from ingestion_failure failure where failure.ingestion_run_id=failed.id
              and failure.failure_type in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED')
              and not exists (select 1 from ingestion_stage repaired where repaired.ingestion_run_id=success.id
                and failure.failure_type='PROCESSING_' || repaired.stage || '_FAILED' and repaired.outcome='SUCCESS'))
        """;

  static String recoveryProof(String where) {
    return "select proof.* from ("
        + RECOVERY_CANDIDATES
        + where
        + ") proof join raw_record failed_raw on failed_raw.id=proof.failed_raw_id"
        + " join raw_record recovery_raw on recovery_raw.id=proof.recovery_raw_id"
        + " where failed_raw.payload_bytes=recovery_raw.payload_bytes";
  }

  static final String COVERAGE_PROOF =
      """
        select success.id recovery_run_id,failed.id failed_run_id
        from ingestion_run failed join ingestion_run success
          on success.source_system=failed.source_system and success.connector_name=failed.connector_name
          and success.status='SUCCESS' and success.completed_at is not null
          and success.started_at>failed.started_at
          and success.input_watermark is not distinct from failed.input_watermark
          and (success.started_at at time zone ?)::date=(failed.started_at at time zone ?)::date
        where failed.status in ('FAILED','PARTIAL')
          and failed.connector_name=any(?)
          and exists (select 1 from ingestion_failure f where f.ingestion_run_id=failed.id and not f.note)
          and not exists (select 1 from ingestion_failure f where f.ingestion_run_id=failed.id and not f.note
            and f.failure_type<>all(?))
          and not exists (select 1 from ingestion_failure f where f.ingestion_run_id=success.id
            and (not f.note or f.failure_type<>all(?)))
          and not exists (select 1 from ingestion_stage s where s.ingestion_run_id=success.id and s.outcome='FAILED')
        """;

  private static final String UNRESOLVED =
      " and not exists (select 1 from ingestion_incident_resolution done where done.failed_run_id=failed.id)";

  private final JdbcTemplate jdbc;
  private final ObjectProvider<SourceConnector> pullConnectors;
  private final String venueZone;

  IncidentClosure(
      JdbcTemplate jdbc,
      ObjectProvider<SourceConnector> pullConnectors,
      @Value("${app.venue.timezone:Australia/Melbourne}") String venueZone) {
    this.jdbc = jdbc;
    this.pullConnectors = pullConnectors;
    this.venueZone = java.time.ZoneId.of(venueZone).getId();
  }

  record Closure(
      UUID failedRunId, UUID recoveryRunId, UUID failedRawId, UUID recoveryRawId, String basis) {}

  @Transactional(propagation = Propagation.MANDATORY)
  int closeProvenBy(UUID recoveryRunId) {
    var closures =
        proven(
            " and success.id=?",
            " and recovered.source_record_ref is not distinct from original.source_record_ref",
            List.of(recoveryRunId));
    closures.forEach(this::record);
    return closures.size();
  }

  @Transactional
  List<Closure> closeAllProven(boolean dryRun) {
    var closures = proven("", "", List.of());
    if (!dryRun) closures.forEach(this::record);
    return closures;
  }

  @Transactional(readOnly = true)
  List<Closure> coverageCandidates(UUID failedRunId) {
    return coverage(
        COVERAGE_PROOF + " and failed.id=? order by success.started_at, success.id limit 100",
        List.of(failedRunId));
  }

  @Transactional(propagation = Propagation.MANDATORY)
  boolean close(UUID failedRunId, UUID recoveryRunId, UUID actor) {
    var proof =
        proven(" and failed.id=? and success.id=?", "", List.of(failedRunId, recoveryRunId));
    if (proof.size() != 1) return false;
    var closure = proof.getFirst();
    jdbc.update(
        """
        insert into ingestion_incident_resolution(failed_run_id,recovery_run_id,failed_raw_id,recovery_raw_id,
          actor_id,basis,automatic)
        values (?,?,?,?,?,?,false) on conflict (failed_run_id) do nothing
        """,
        closure.failedRunId(),
        closure.recoveryRunId(),
        closure.failedRawId(),
        closure.recoveryRawId(),
        actor,
        closure.basis());
    return true;
  }

  private List<Closure> proven(String filter, String sameDelivery, List<Object> params) {
    var byBytes =
        jdbc.query(
            "select distinct on (failed_run_id) * from ("
                + recoveryProof(UNRESOLVED + sameDelivery + filter)
                + ") proof order by failed_run_id, recovery_run_id",
            (rs, n) ->
                new Closure(
                    rs.getObject("failed_run_id", UUID.class),
                    rs.getObject("recovery_run_id", UUID.class),
                    rs.getObject("failed_raw_id", UUID.class),
                    rs.getObject("recovery_raw_id", UUID.class),
                    BYTE_IDENTITY),
            params.toArray());
    var covered =
        coverage(
            "select distinct on (failed_run_id) * from ("
                + COVERAGE_PROOF
                + UNRESOLVED
                + filter
                + ") proof order by failed_run_id, recovery_run_id",
            params);
    var byFailedRun = new java.util.LinkedHashMap<UUID, Closure>();
    byBytes.forEach(c -> byFailedRun.putIfAbsent(c.failedRunId(), c));
    covered.forEach(c -> byFailedRun.putIfAbsent(c.failedRunId(), c));
    return List.copyOf(byFailedRun.values());
  }

  private List<Closure> coverage(String sql, List<Object> params) {
    return jdbc.query(
        (Connection con) -> {
          var ps = con.prepareStatement(sql);
          ps.setString(1, venueZone);
          ps.setString(2, venueZone);
          ps.setArray(
              3,
              con.createArrayOf(
                  "text", pullConnectors.stream().map(SourceConnector::connectorName).toArray()));
          ps.setArray(
              4, con.createArrayOf("text", FailureTaxonomy.coverageClosableTypes().toArray()));
          ps.setArray(
              5,
              con.createArrayOf(
                  "text",
                  FailureTaxonomy.typesOf(FailureTaxonomy.FailureClass.FALSE_FLAG).toArray()));
          for (int i = 0; i < params.size(); i++) ps.setObject(6 + i, params.get(i));
          return ps;
        },
        (rs, n) ->
            new Closure(
                rs.getObject("failed_run_id", UUID.class),
                rs.getObject("recovery_run_id", UUID.class),
                null,
                null,
                COVERAGE));
  }

  private void record(Closure closure) {
    jdbc.update(
        """
        insert into ingestion_incident_resolution(failed_run_id,recovery_run_id,failed_raw_id,recovery_raw_id,
          actor_id,basis,automatic)
        values (?,?,?,?,null,?,true) on conflict (failed_run_id) do nothing
        """,
        closure.failedRunId(),
        closure.recoveryRunId(),
        closure.failedRawId(),
        closure.recoveryRawId(),
        closure.basis());
  }
}
