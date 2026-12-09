SELECT now() captured_at,current_setting('default_transaction_read_only') default_read_only,current_setting('transaction_read_only') read_only;

SELECT r.id,r.connector_name,
(SELECT jsonb_agg(t) FROM (SELECT failure_type,count(*) occurrences FROM ingestion_failure WHERE ingestion_run_id=r.id GROUP BY 1 ORDER BY 1)t) failures,
(SELECT jsonb_agg(t) FROM (SELECT dataset,stage,outcome,count(*) occurrences FROM ingestion_stage WHERE ingestion_run_id=r.id GROUP BY 1,2,3 ORDER BY 1,2,3)t) stages,
(SELECT jsonb_agg(t) FROM (SELECT fetcher_identity,count(*) records,count(DISTINCT payload_sha256) digests,sum(payload_byte_length) bytes FROM raw_record WHERE ingestion_run_id=r.id GROUP BY 1 ORDER BY 1)t) raw_groups
FROM ingestion_run r WHERE status IN ('FAILED','PARTIAL') ORDER BY r.id;

SELECT r.ingestion_run_id,r.id raw_id,r.payload_sha256,
(SELECT count(*) FROM canonical_invoice c WHERE c.raw_record_id=r.id) header_versions,
(SELECT count(*) FROM canonical_invoice_line c WHERE c.raw_record_id=r.id) line_versions
FROM raw_record r JOIN ingestion_run i ON i.id=r.ingestion_run_id WHERE i.connector_name='ctb-invoices' AND i.status IN ('FAILED','PARTIAL') ORDER BY r.ingestion_run_id;

SELECT r.id,r.started_at,r.completed_at,r.fetched_count,r.persisted_count,
(SELECT jsonb_agg(t) FROM (SELECT a.delivery_id,a.child_run_id,a.raw_id,a.phase,a.outcome,a.failure_type,a.accepted_invoices,a.held_invoices,a.accepted_lines,a.held_lines FROM sftp_delivery_attempt a WHERE a.parent_poll_run_id=r.id ORDER BY a.started_at)t) attempts
FROM ingestion_run r WHERE connector_name='ctb-sftp' AND status IN ('FAILED','PARTIAL') ORDER BY r.started_at;

SELECT c.*,(SELECT count(*) FROM ctb_revenue_capture_page p WHERE p.capture_id=c.id) pages,(SELECT count(*) FROM ctb_revenue_capture_row p WHERE p.capture_id=c.id) rows FROM ctb_revenue_capture c JOIN ingestion_run r ON r.id=c.ingestion_run_id WHERE r.status IN ('FAILED','PARTIAL') ORDER BY c.captured_from;

SELECT c.ingestion_run_id,c.status,c.qualification,c.observation_kind,count(*) parents FROM inventory_parent_capture c JOIN ingestion_run r ON r.id=c.ingestion_run_id WHERE r.status IN ('FAILED','PARTIAL') GROUP BY 1,2,3,4 ORDER BY 1,2,3,4;

SELECT count(*) FILTER(WHERE c.id IS NULL) orphan_resolved,count(*) FILTER(WHERE r.canonical_version_id IS NULL) missing_resolved,count(*) FILTER(WHERE c.id IS NOT NULL AND r.canonical_version_id IS NOT NULL AND (c.quantity_sold IS DISTINCT FROM r.quantity_sold OR c.amount IS DISTINCT FROM r.amount OR c.trading_date IS DISTINCT FROM r.trading_date OR c.raw_record_id IS DISTINCT FROM r.raw_record_id OR c.logical_entity_id IS DISTINCT FROM r.logical_entity_id)) differing FROM (SELECT * FROM canonical_sale_item WHERE superseded_at IS NULL) c FULL JOIN resolved_sale_line r ON c.id=r.canonical_version_id;

SELECT count(*) groups FROM (SELECT logical_entity_id FROM canonical_sale_item WHERE superseded_at IS NULL GROUP BY 1 HAVING count(*)>1)t;

SELECT count(*) records,sum(octet_length(payload_bytes)) bytes,count(*) FILTER(WHERE payload_bytes IS NULL) missing_bytes,count(*) FILTER(WHERE payload_byte_length IS DISTINCT FROM octet_length(payload_bytes)) bad_length,count(*) FILTER(WHERE payload_sha256 IS DISTINCT FROM encode(sha256(payload_bytes),'hex')) bad_hash FROM raw_record raw JOIN ingestion_run r ON r.id=raw.ingestion_run_id WHERE r.status IN ('FAILED','PARTIAL');
