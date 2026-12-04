-- Read-only evidence query; run only under the audit helper transaction/timeouts.
with candidates as (
 select distinct run.id from ingestion_run run join raw_record raw on raw.ingestion_run_id=run.id
 where raw.payload_sha256='8a7c56bf911c020ee7989a51d7f8f4c534b81bf4a423a05f5607d39eca07650b'
 and run.started_at<(select started_at from ingestion_run where id='1fd5c256-beee-4419-bfcf-f7c71f2aabcb')
), gates as (
 select failed.id failed_run_id, original.id failed_raw_id, success.id recovery_run_id, recovered.id recovery_raw_id,
 failed.source_system=success.source_system same_source,
 failed.connector_name=success.connector_name same_connector,
 failed.id<>success.id distinct_runs,
 success.started_at>failed.started_at later_recovery,
 success.completed_at is not null recovery_completed,
 success.status in ('SUCCESS','PARTIAL') recovery_status,
 failed.status in ('FAILED','PARTIAL') original_status,
 (select count(*) from raw_record where ingestion_run_id=failed.id)=1 original_single_payload,
 (select count(*) from raw_record where ingestion_run_id=success.id)=1 recovery_single_payload,
 original.fetcher_identity=recovered.fetcher_identity same_fetcher,
 original.payload_sha256=recovered.payload_sha256 same_digest,
 original.payload_bytes=recovered.payload_bytes same_bytes,
 exists(select 1 from ingestion_failure where ingestion_run_id=failed.id and failure_type in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED')) original_processing_failure,
 not exists(select 1 from ingestion_failure where ingestion_run_id=failed.id and failure_type not in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED','INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD','SALE_ITEM_METADATA_UNOBSERVED','RECEIPT_EVIDENCE_UNVERIFIED')) original_allowed_failures,
 not exists(select 1 from ingestion_failure failure where failure.ingestion_run_id=failed.id and failure.failure_type in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED') and not exists(select 1 from ingestion_stage repaired where repaired.ingestion_run_id=success.id and failure.failure_type='PROCESSING_' || repaired.stage || '_FAILED' and repaired.outcome='SUCCESS')) failed_stages_repaired,
 not exists(select 1 from ingestion_failure where ingestion_run_id=success.id and failure_type not in ('SALE_ITEM_METADATA_UNOBSERVED','RECEIPT_EVIDENCE_UNVERIFIED')) recovery_allowed_failures,
 not exists(select 1 from ingestion_stage where ingestion_run_id=success.id and outcome='FAILED') recovery_no_failed_stages,
 exists(select 1 from ingestion_stage where ingestion_run_id=success.id and stage in ('CANONICALIZED','ENRICHED') and outcome='SUCCESS') recovery_processed,
 (select jsonb_agg(distinct failure_type) from ingestion_failure where ingestion_run_id=failed.id) original_failure_types
 from candidates c join ingestion_run failed on failed.id=c.id
 left join raw_record original on original.ingestion_run_id=failed.id
 cross join ingestion_run success left join raw_record recovered on recovered.ingestion_run_id=success.id
 where success.id='1fd5c256-beee-4419-bfcf-f7c71f2aabcb'
)
select * from gates order by failed_run_id,failed_raw_id,recovery_raw_id;
