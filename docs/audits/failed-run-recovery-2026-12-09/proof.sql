SELECT jsonb_build_object('section', 'snapshot', 'data', coalesce(jsonb_agg(t), '[]'::jsonb)) FROM (SELECT now() captured_at,current_setting('transaction_read_only') read_only,current_setting('default_transaction_read_only') default_read_only) t;SELECT jsonb_build_object('section', 'proof', 'data', coalesce(jsonb_agg(t), '[]'::jsonb)) FROM (
        select failed.id failed_run_id,success.id recovery_run_id,original.id failed_raw_id,recovered.id recovery_raw_id
        from ingestion_run failed join raw_record original on original.ingestion_run_id=failed.id
        join ingestion_run success on success.source_system=failed.source_system
          and success.connector_name=failed.connector_name and success.status in ('SUCCESS','PARTIAL')
          and success.started_at>failed.started_at and success.completed_at is not null
        join raw_record recovered on recovered.ingestion_run_id=success.id
          and recovered.fetcher_identity=original.fetcher_identity
          and recovered.payload_sha256=original.payload_sha256
          and recovered.payload_bytes=original.payload_bytes
        where original.payload_sha256='8a7c56bf911c020ee7989a51d7f8f4c534b81bf4a423a05f5607d39eca07650b' AND success.id='1fd5c256-beee-4419-bfcf-f7c71f2aabcb' and failed.status in ('FAILED','PARTIAL')
          and (select count(*) from raw_record where ingestion_run_id=failed.id)=1
          and (select count(*) from raw_record where ingestion_run_id=success.id)=1
          and exists (select 1 from ingestion_failure where ingestion_run_id=failed.id
            and failure_type in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED'))
          and not exists (select 1 from ingestion_failure where ingestion_run_id=failed.id
            and failure_type not in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED',
              'INVOICE_IDENTITY_WITHHELD','INVOICE_REVISION_WITHHELD','SALE_ITEM_METADATA_UNOBSERVED','RECEIPT_EVIDENCE_UNVERIFIED'))
          and not exists (
            select 1 from ingestion_failure failure where failure.ingestion_run_id=failed.id
              and failure.failure_type in ('PROCESSING_PARSED_FAILED','PROCESSING_CANONICALIZED_FAILED','PROCESSING_ENRICHED_FAILED')
              and not exists (select 1 from ingestion_stage repaired where repaired.ingestion_run_id=success.id
                and failure.failure_type='PROCESSING_' || repaired.stage || '_FAILED' and repaired.outcome='SUCCESS'))
          and not exists (select 1 from ingestion_failure where ingestion_run_id=success.id
            and failure_type not in ('SALE_ITEM_METADATA_UNOBSERVED','RECEIPT_EVIDENCE_UNVERIFIED'))
          and not exists (select 1 from ingestion_stage where ingestion_run_id=success.id and outcome='FAILED')
          and exists (select 1 from ingestion_stage where ingestion_run_id=success.id
            and stage in ('CANONICALIZED','ENRICHED') and outcome='SUCCESS')
        ) t;