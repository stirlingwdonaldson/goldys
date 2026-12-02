-- Dated read-only evidence queries, 2 December 2026. Run only through audit.read
-- with default_transaction_read_only=on, repeatable-read and bounded timeouts.
-- SELECTs only; no source fetch, replay or approval manifest.

-- snapshot
SELECT now() captured_at,current_setting('transaction_read_only') read_only,current_setting('default_transaction_read_only') default_read_only;

-- headline_gaps
SELECT d::date missing_date FROM generate_series('2020-11-23'::date,'2026-12-01'::date,'1 day') d LEFT JOIN resolved_daily_sales s ON s.trading_date=d::date WHERE s.trading_date IS NULL ORDER BY 1;

-- headline_quality
SELECT min(trading_date),max(trading_date),count(*) dates,count(*) FILTER(WHERE net_sales IS NULL) null_net,count(*) FILTER(WHERE has_conflict) conflicts FROM resolved_daily_sales;

-- lightspeed_2025
SELECT count(*) lines,sum(amount)::text gross,sum(quantity_sold)::text quantity FROM canonical_sale_item WHERE superseded_at IS NULL AND trading_date BETWEEN '2025-01-01' AND '2025-12-31';

-- retained_2025
SELECT count(*) copies,min(payload_byte_length) bytes FROM raw_record WHERE payload_sha256='c3bda72763ffa8638d1608309a685e008e376cc20f75a28abc394e2ccf7cb182';

-- ctb_detail_gaps
SELECT d::date missing_date FROM generate_series('2026-07-08'::date,'2026-12-01'::date,'1 day') d WHERE NOT EXISTS (SELECT 1 FROM source_product_sale_fact f WHERE f.superseded_at IS NULL AND f.trading_date=d::date) ORDER BY 1;

-- ctb_costs
SELECT count(*) facts,count(*) FILTER(WHERE cost_per_unit=0 AND quantity_sold<>0) zero_unit_nonzero_qty,count(*) FILTER(WHERE cost_per_unit IS NULL OR total_food_cost IS NULL) missing_cost_fields FROM source_product_sale_fact WHERE superseded_at IS NULL;

-- classification
SELECT count(*) dates,count(*) FILTER(WHERE unknowns=0 AND missing_net=0) fully_classified_known_net FROM (SELECT trading_date,count(*) FILTER(WHERE sales_nature='UNKNOWN') unknowns,count(*) FILTER(WHERE net_amount IS NULL) missing_net FROM resolved_reporting_sales GROUP BY 1) d;

-- labour
SELECT measure,min(labour_date),max(labour_date),count(*) facts,count(*) FILTER(WHERE shift_start IS NULL OR shift_end IS NULL) missing_endpoints,count(*) FILTER(WHERE actual_cost IS NULL) unknown_actual_cost,count(*) FILTER(WHERE actual_cost=0) zero_actual_cost FROM canonical_labour_entry WHERE superseded_at IS NULL GROUP BY 1;

-- invoice_links
SELECT count(*) headers,count(*) FILTER(WHERE supplier_logical_id IS NULL) missing_supplier,min(invoice_date) FILTER(WHERE invoice_date>='2026-01-01') first_2026 FROM canonical_invoice WHERE superseded_at IS NULL;

-- invoice_lines
SELECT count(*) lines,count(*) FILTER(WHERE invoice_logical_id IS NULL) missing_invoice,count(*) FILTER(WHERE line_total IS NULL) missing_amount FROM canonical_invoice_line WHERE superseded_at IS NULL;

-- invoice_flags
SELECT flag_type,count(*) flags FROM invoice_ingest_flag WHERE resolved_at IS NULL GROUP BY 1 ORDER BY 1;

-- stock_headers
SELECT stocktake_id,stocktake_date,total_stock_value::text,is_partial,is_locked FROM canonical_stocktake WHERE superseded_at IS NULL AND stocktake_id IN (41,45);

-- stock_lines
SELECT stocktake_id,count(*) lines,sum(line_value)::text value FROM canonical_stock_count WHERE superseded_at IS NULL AND stocktake_id IN (41,45) GROUP BY 1;

-- stock_raw_shape
WITH r AS (SELECT source_record_ref,convert_from(payload_bytes,'UTF8')::jsonb j,fetched_at FROM raw_record WHERE fetcher_identity='ctb-stocktake-detail' AND source_record_ref='stocktake:45' ORDER BY fetched_at DESC LIMIT 1) SELECT source_record_ref,fetched_at,jsonb_object_keys(j) key FROM r;

-- stock_raw_comparison
WITH latest AS (SELECT DISTINCT ON (source_record_ref) source_record_ref,ingestion_run_id FROM raw_record WHERE fetcher_identity='ctb-stocktake-detail' AND source_record_ref IN ('stocktake:45','stocktake:41') ORDER BY source_record_ref,fetched_at DESC),
pages AS (SELECT r.id,r.payload_sha256,r.source_record_ref,r.ingestion_run_id,convert_from(r.payload_bytes,'UTF8')::jsonb j FROM raw_record r JOIN latest l USING(source_record_ref,ingestion_run_id) WHERE fetcher_identity='ctb-stocktake-detail'),
entries AS (SELECT p.*,e FROM pages p CROSS JOIN LATERAL jsonb_array_elements(j->'data') e),
unique_rows AS (SELECT DISTINCT source_record_ref,e FROM entries),
agg AS (SELECT source_record_ref,count(*) unique_rows,count(DISTINCT e->>'id') unique_ids,sum((e->>'subTotal')::numeric)::text raw_value FROM unique_rows GROUP BY 1)
SELECT a.*, (SELECT count(*) FROM pages p WHERE p.source_record_ref=a.source_record_ref) pages,
(SELECT min((j->>'totalCount')::int) FROM pages p WHERE p.source_record_ref=a.source_record_ref) min_advertised,
(SELECT max((j->>'totalCount')::int) FROM pages p WHERE p.source_record_ref=a.source_record_ref) max_advertised,
(SELECT count(*) FROM entries e WHERE e.source_record_ref=a.source_record_ref) occurrences,
(SELECT count(*) FROM canonical_stock_count c WHERE c.superseded_at IS NULL AND 'stocktake:'||c.stocktake_id=a.source_record_ref AND NOT EXISTS(SELECT 1 FROM unique_rows u WHERE u.source_record_ref=a.source_record_ref AND (u.e->>'id')::int=c.line_id)) absent_current_lines,
(SELECT sum(c.line_value)::text FROM canonical_stock_count c WHERE c.superseded_at IS NULL AND 'stocktake:'||c.stocktake_id=a.source_record_ref AND NOT EXISTS(SELECT 1 FROM unique_rows u WHERE u.source_record_ref=a.source_record_ref AND (u.e->>'id')::int=c.line_id)) absent_current_value,
(SELECT jsonb_agg(jsonb_build_object('raw_id',id,'sha256',payload_sha256)) FROM pages p WHERE p.source_record_ref=a.source_record_ref) manifest
FROM agg a;
