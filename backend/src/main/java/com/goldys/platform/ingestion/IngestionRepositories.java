package com.goldys.platform.ingestion;

import com.goldys.platform.semantic.RawRecordSummary;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface IngestionRunRepository extends JpaRepository<IngestionRun, UUID> {
  String COMPANION_RUN =
      " (r.source_system='LIGHTSPEED' and r.connector_name in ('lightspeed-receipt-mapping-scope','lightspeed-sales-feed-scope'))";

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select r from IngestionRun r where r.id = :id")
  Optional<IngestionRun> findByIdForUpdate(UUID id);

  @Query("select r.id from IngestionRun r where r.status = :status order by r.id")
  List<UUID> findIdsByStatus(IngestionStatus status);

  @Query(
      "select r.id from IngestionRun r where r.status = :status and r.startedAt < :before order by r.id")
  List<UUID> findIdsByStatusStartedBefore(IngestionStatus status, Instant before);

  List<IngestionRun> findAllByOrderByStartedAtDesc();

  List<IngestionRun> findByStartedAtGreaterThanEqual(Instant startedAt);

  Optional<IngestionRun> findFirstBySourceSystemAndConnectorNameAndStatusOrderByStartedAtAsc(
      String sourceSystem, String connectorName, IngestionStatus status);

  List<IngestionRun> findByStatus(IngestionStatus status);

  @Query(
      "select r from IngestionRun r where r.startedAt = "
          + "(select max(r2.startedAt) from IngestionRun r2 where r2.sourceSystem = r.sourceSystem)")
  List<IngestionRun> latestPerSource();

  @Query(
      value =
          """
          with recursive connectors as (
            (select source_system, connector_name from ingestion_run
             order by source_system, connector_name limit 1)
            union all
            select n.source_system, n.connector_name from connectors c cross join lateral (
              select x.source_system, x.connector_name from ingestion_run x
              where (x.source_system, x.connector_name) > (c.source_system, c.connector_name)
              order by x.source_system, x.connector_name limit 1) n
          )
          select r.* from connectors c cross join lateral (
            select * from ingestion_run x
            where x.source_system=c.source_system and x.connector_name=c.connector_name
            order by x.started_at desc, x.id desc limit 1) r
          order by r.source_system, r.connector_name
          """,
      nativeQuery = true)
  List<IngestionRun> latestPerConnector();

  @Query(
      value =
          """
          select r.* from ingestion_run r join (
            select distinct on (raw.fetcher_identity,raw.source_record_ref,raw.payload_sha256) raw.ingestion_run_id
            from raw_record raw join ingestion_run attempt on attempt.id=raw.ingestion_run_id
            where raw.source_system='CTB' and raw.source_record_ref like 'sftp:%'
              and raw.fetcher_identity in ('ctb-invoices','ctb-sftp')
              and (attempt.status in ('PARTIAL','FAILED') or exists (
                select 1 from ingestion_failure hold where hold.ingestion_run_id=attempt.id
                  and hold.failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD')))
              and not exists (select 1 from ingestion_incident_resolution resolution where resolution.failed_run_id=attempt.id)
              and not exists (
                select 1 from raw_record newer
                join ingestion_run success on success.id=newer.ingestion_run_id
                join ingestion_stage stage on stage.ingestion_run_id=success.id
                where newer.source_system=raw.source_system
                  and newer.fetcher_identity=raw.fetcher_identity
                  and newer.source_record_ref=raw.source_record_ref
                  and newer.payload_sha256=raw.payload_sha256
                  and newer.fetched_at>raw.fetched_at and success.status='SUCCESS'
                  and stage.stage in ('CANONICALIZED','ENRICHED') and stage.outcome='SUCCESS'
                  and not exists (
                    select 1 from ingestion_failure hold where hold.ingestion_run_id=success.id
                      and hold.failure_type in ('INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD'))
                  and not exists (
                    select 1 from ingestion_failure failure where failure.ingestion_run_id=attempt.id
                      and failure.failure_type in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED')
                      and not exists (select 1 from ingestion_stage repaired where repaired.ingestion_run_id=success.id
                        and failure.failure_type='PROCESSING_' || repaired.stage || '_FAILED' and repaired.outcome='SUCCESS')))
            order by raw.fetcher_identity,raw.source_record_ref,raw.payload_sha256, raw.fetched_at desc, raw.id desc
          ) delivery on delivery.ingestion_run_id=r.id order by r.started_at desc
      """,
      nativeQuery = true)
  List<IngestionRun> outstandingSftpRuns();

  @Query(
      value =
          """
      with failed_single as (
        select raw.ingestion_run_id id from raw_record raw
        join ingestion_run fr on fr.id=raw.ingestion_run_id
        where fr.status in ('FAILED','PARTIAL')
        group by raw.ingestion_run_id having count(*)=1
      ), repeated_failed_delivery as (
        select original.ingestion_run_id id
        from failed_single s join raw_record original on original.ingestion_run_id=s.id
        join ingestion_run fr on fr.id=original.ingestion_run_id
        join raw_record newer on newer.payload_sha256=original.payload_sha256
          and newer.source_system=original.source_system
          and newer.fetcher_identity=original.fetcher_identity
          and (newer.fetched_at,newer.id)>(original.fetched_at,original.id)
        join ingestion_run attempt on attempt.id=newer.ingestion_run_id
          and attempt.connector_name=fr.connector_name and attempt.status in ('FAILED','PARTIAL')
      ), unresolved as (
        select r.id,r.source_system,r.connector_name,r.started_at,
          coalesce(min(f.occurred_at),r.started_at) oldest_failure_at,
          greatest(count(f.id),1) failure_count
        from ingestion_run r left join ingestion_failure f on f.ingestion_run_id=r.id
        where r.status in ('FAILED','PARTIAL')
          and r.id not in (select id from repeated_failed_delivery)
          and not """
              + COMPANION_RUN
              + """
          and not exists (select 1 from ingestion_incident_resolution resolution where resolution.failed_run_id=r.id)
          and (not exists (select 1 from ingestion_failure x where x.ingestion_run_id=r.id)
            or exists (select 1 from ingestion_failure x where x.ingestion_run_id=r.id
              and x.failure_type not in ('SALE_ITEM_METADATA_UNOBSERVED','RECEIPT_EVIDENCE_UNVERIFIED')))
          and not exists (
            select 1 from raw_record raw where raw.ingestion_run_id=r.id
              and raw.source_system='CTB' and raw.source_record_ref like 'sftp:%'
              and raw.fetcher_identity in ('ctb-invoices','ctb-sftp'))
        group by r.id
      ), oldest as (
        select distinct on (source_system,connector_name)
          source_system,connector_name,id,oldest_failure_at
        from unresolved
        order by source_system,connector_name,oldest_failure_at,started_at,id
      ), totals as (
        select source_system,connector_name,count(*) run_count,sum(failure_count) failure_count
        from unresolved group by source_system,connector_name
      )
      select oldest.source_system as sourceSystem,oldest.connector_name as connectorName,
        oldest.id as oldestRunId,oldest.oldest_failure_at as oldestFailureAt,
        totals.run_count as unresolvedRunCount,totals.failure_count as unresolvedFailureCount
      from oldest join totals using(source_system,connector_name)
      order by source_system,connector_name
      """,
      nativeQuery = true)
  List<UnresolvedConnectorFailures> unresolvedNonSftpFailures();

  @Query(
      value =
          """
      with page as (
        select r.* from ingestion_run r
        where r.status in ('FAILED','PARTIAL') and not """
              + COMPANION_RUN
              + """
          and (cast(:source as text) is null or r.source_system=:source)
          and (cast(:connector as text) is null or r.connector_name=:connector)
        order by r.started_at desc,r.id desc limit 26 offset :offset
      )
      select r.id as runId,r.source_system as source,r.connector_name as connectorName,
        r.status as status,r.started_at as startedAt,r.completed_at as completedAt,
        oldest.failure_type as failureType,coalesce(oldest.occurred_at,r.started_at) as failureAt,
        counts.failure_count as failureCount
      from page r
      left join lateral (
        select f.failure_type,f.occurred_at from ingestion_failure f
        where f.ingestion_run_id=r.id order by f.occurred_at,f.id limit 1
      ) oldest on true
      join lateral (
        select count(*) as failure_count from ingestion_failure f where f.ingestion_run_id=r.id
      ) counts on true
      order by r.started_at desc,r.id desc
      """,
      nativeQuery = true)
  List<RetainedFailureEvidenceRow> retainedFailureEvidence(
      @Param("source") String source,
      @Param("connector") String connector,
      @Param("offset") int offset);

  @Query(
      "select new com.goldys.platform.ingestion.StatusCount(r.status, count(r)) "
          + "from IngestionRun r where r.connectorName <> :excludedConnector group by r.status")
  List<StatusCount> statusCountsExcludingConnector(
      @Param("excludedConnector") String excludedConnector);

  @Query(
      value =
          "select avg(extract(epoch from (completed_at - started_at))) from ingestion_run r "
              + "where status in ('FAILED', 'PARTIAL') and completed_at is not null and not "
              + COMPANION_RUN,
      nativeQuery = true)
  Double avgFailedDurationSeconds();
}

interface RawRecordRepository
    extends JpaRepository<RawRecord, UUID>, JpaSpecificationExecutor<RawRecord> {
  @Query(
      value =
          """
      select id from raw_record where id=:id and source_system='CTB' and fetch_method='API'
        and fetcher_identity=:fetcher and content_type like 'application/json%'
        and (cast(:parentRef as text) is null or source_record_ref=:parentRef)
        and payload_byte_length between 0 and 4000000
        and octet_length(payload_bytes)=payload_byte_length
      """,
      nativeQuery = true)
  Optional<UUID> boundedCtbInventoryPageId(
      @Param("id") UUID id, @Param("fetcher") String fetcher, @Param("parentRef") String parentRef);

  @Query(
      "select new com.goldys.platform.semantic.RecipeEvidence(r.id,r.sourceSystem,r.fetcherIdentity,:endpoint,r.sourceRecordRef,r.fetchedAt,r.ingestionRunId,r.payloadSha256) from RawRecord r where r.id=:id")
  Optional<com.goldys.platform.semantic.RecipeEvidence> recipeEvidence(UUID id, String endpoint);

  List<RawRecord> findByIngestionRunId(UUID ingestionRunId);

  List<RawRecord> findBySourceSystem(String sourceSystem);

  List<RawRecord> findBySourceSystemAndContentType(String sourceSystem, String contentType);

  Optional<RawRecordDigest>
      findFirstBySourceSystemAndFetcherIdentityAndSourceRecordRefOrderByFetchedAtDesc(
          String sourceSystem, String fetcherIdentity, String sourceRecordRef);

  @Query(
      """
      select r.id as id, r.sourceRecordRef as sourceRecordRef, r.fetchedAt as fetchedAt
      from RawRecord r
      where r.sourceSystem = :source and r.fetcherIdentity = :fetcher
      order by r.fetchedAt, r.id
      """)
  List<RawRecordRefRow> findRefsBySourceSystemAndFetcherIdentity(
      @Param("source") String source, @Param("fetcher") String fetcher);

  @Query(
      """
      select new com.goldys.platform.semantic.RawRecordSummary(
          r.id, r.sourceSystem, r.fetcherIdentity, str(r.fetchMethod), r.contentType,
          r.characterEncoding, r.fetchedAt, r.payloadByteLength, r.payloadSha256)
      from RawRecord r
      where (:source is null or r.sourceSystem = :source)
        and (:fetcher is null or r.fetcherIdentity = :fetcher)
        and (:method is null or r.fetchMethod = :method)
        and r.fetchedAt >= :from
        and r.fetchedAt <= :to
      order by r.fetchedAt desc
      """)
  Page<RawRecordSummary> findSummaries(
      @Param("source") String source,
      @Param("fetcher") String fetcher,
      @Param("method") FetchMethod method,
      @Param("from") Instant from,
      @Param("to") Instant to,
      Pageable pageable);
}

interface IngestionStageRepository extends JpaRepository<IngestionStage, UUID> {
  List<IngestionStage> findByIngestionRunId(UUID ingestionRunId);
}

record StatusCount(IngestionStatus status, long count) {}

interface RawRecordDigest {
  UUID getId();

  String getPayloadSha256();
}

interface RawRecordRefRow {
  UUID getId();

  String getSourceRecordRef();

  Instant getFetchedAt();
}

interface UnresolvedConnectorFailures {
  String getSourceSystem();

  String getConnectorName();

  UUID getOldestRunId();

  Instant getOldestFailureAt();

  long getUnresolvedRunCount();

  long getUnresolvedFailureCount();
}

interface RetainedFailureEvidenceRow {
  UUID getRunId();

  String getSource();

  String getConnectorName();

  String getStatus();

  Instant getStartedAt();

  Instant getCompletedAt();

  String getFailureType();

  Instant getFailureAt();

  long getFailureCount();
}
