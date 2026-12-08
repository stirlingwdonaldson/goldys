-- Read-only collection queries used on 8 December 2026. Rerunning observes current state; it does not reconstruct the historical cutoff.

-- recent-runs
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'snapshot',now(),current_setting('transaction_read_only');
SELECT 'runtime',observed_at,git_revision,build_version,git_dirty FROM processing_runtime_observation ORDER BY observed_at DESC LIMIT 8;
SELECT 'runs',source_system,connector_name,status,count(*),min(started_at),max(started_at),sum(fetched_count),sum(persisted_count),sum(processed_count),sum(deferred_count) FROM ingestion_run WHERE started_at >= now()-interval '7 days' GROUP BY 2,3,4 ORDER BY 2,3,4;
SELECT 'failures',f.source_system,r.connector_name,f.failure_type,count(*),min(f.occurred_at),max(f.occurred_at) FROM ingestion_failure f JOIN ingestion_run r ON r.id=f.ingestion_run_id WHERE f.occurred_at >= now()-interval '7 days' GROUP BY 2,3,4 ORDER BY 2,3,4;
SELECT 'latest',id,source_system,connector_name,status,started_at,completed_at,fetched_count,persisted_count,processed_count,deferred_count FROM (SELECT r.*,row_number() OVER(PARTITION BY source_system,connector_name ORDER BY started_at DESC) rn FROM ingestion_run r) t WHERE rn<=2 ORDER BY source_system,connector_name,started_at;
SELECT 'stage',source_system,dataset,stage,outcome,count(*),max(occurred_at) FROM ingestion_stage WHERE occurred_at>=now()-interval '7 days' GROUP BY 2,3,4,5 ORDER BY 2,3,4,5;
SELECT 'schema',table_name,string_agg(column_name,', ' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND (table_name LIKE '%attempt%' OR table_name LIKE '%capture%' OR table_name LIKE '%pending%' OR table_name LIKE '%admission%' OR table_name LIKE '%schedule%') GROUP BY table_name ORDER BY table_name;
ROLLBACK;

-- run-detail
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'latest_failure',source_system,failure_type,occurred_at,detail,failure_scopes FROM (SELECT f.*,row_number() over (partition by source_system,failure_type order by occurred_at desc) rn FROM ingestion_failure f WHERE occurred_at>now()-interval '7 days') t WHERE rn=1;
SELECT 'ctb_capture',r.started_at,c.status,c.qualification,count(*),sum((select count(*) from inventory_parent_capture_page p where p.capture_id=c.id)) pages FROM inventory_parent_capture c JOIN ingestion_run r on r.id=c.ingestion_run_id WHERE r.started_at>now()-interval '7 days' GROUP BY 2,3,4 ORDER BY 2,3,4;
SELECT 'ctb_revenue',r.started_at,c.status,c.qualification,c.since_date,(select count(*) from ctb_revenue_capture_row cr where cr.capture_id=c.id) rows FROM ctb_revenue_capture c JOIN ingestion_run r on r.id=c.ingestion_run_id WHERE r.started_at>now()-interval '7 days' ORDER BY 2;
SELECT 'delivery',source_system,processing_kind,state,failure_type,count(*),sum(attempt_count),sum(automatic_retries),sum(case when processing_complete then 1 else 0 end) FROM sftp_delivery_recovery GROUP BY 2,3,4,5 ORDER BY 2,3,4;
SELECT 'attempt',phase,outcome,failure_type,count(*),sum(accepted_invoices),sum(held_invoices),sum(accepted_lines),sum(held_lines) FROM sftp_delivery_attempt GROUP BY 2,3,4;
SELECT 'projection',p.projection_kind,coalesce(o.outcome,'UNFINISHED'),o.failure_type,count(*),min(p.started_at),max(p.started_at) FROM projection_attempt p LEFT JOIN projection_attempt_outcome o ON o.attempt_id=p.id GROUP BY 2,3,4;
SELECT 'definitions',d.schedule,d.enabled,d.cron,d.zone,d.observed_at FROM scheduled_definition_observation d ORDER BY d.observed_at;
SELECT 'admission',d.schedule,e.trigger_kind,e.decision,count(*),min(e.observed_at),max(e.observed_at) FROM scheduled_admission_event e JOIN scheduled_definition_observation d ON d.id=e.definition_id GROUP BY 2,3,4;
SELECT 'raw',source_system,fetcher_identity,count(*),count(distinct payload_sha256),max(fetched_at) FROM raw_record WHERE fetched_at>now()-interval '7 days' GROUP BY 2,3 ORDER BY 2,3;
SELECT 'schema',table_name,string_agg(column_name,', ' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND (table_name LIKE 'canonical_%' OR table_name LIKE 'resolved_%' OR table_name LIKE '%refresh%') GROUP BY table_name ORDER BY table_name;
ROLLBACK;

-- schema-probe
BEGIN READ ONLY;
SELECT 'frames',stack_trace FROM ingestion_failure WHERE ingestion_run_id='ce190dc9-4b39-403e-ac63-8151f267dbcd';
SELECT 'raw_metadata',id,payload_sha256,payload_byte_length,content_type,source_record_ref FROM raw_record WHERE id='7540927b-5b69-4821-9413-9c108e408e1c';
WITH doc AS (SELECT convert_from(payload_bytes,'UTF8')::jsonb j FROM raw_record WHERE id='7540927b-5b69-4821-9413-9c108e408e1c') SELECT 'shape',jsonb_typeof(j),jsonb_object_keys(j) FROM doc;
WITH doc AS (SELECT convert_from(payload_bytes,'UTF8')::jsonb j FROM raw_record WHERE id='7540927b-5b69-4821-9413-9c108e408e1c') SELECT 'fields',e.key,jsonb_typeof(e.value),count(*) FROM doc,jsonb_array_elements(j->'data') r,jsonb_each(r) e GROUP BY 2,3 ORDER BY 2,3;
ROLLBACK;

-- link-probe
BEGIN READ ONLY;
WITH docs AS (SELECT id,fetched_at,convert_from(payload_bytes,'UTF8')::jsonb j FROM raw_record WHERE fetcher_identity='ctb-sale-recipe-links' AND fetched_at>now()-interval '4 days'), rows AS (SELECT id,fetched_at,j,r FROM docs,jsonb_array_elements(j->'data') r) SELECT id,min(fetched_at),max((j->>'totalCount')::int),count(*),count(distinct r->>'saleItemRecipeId'),min((r->>'saleItemRecipeId')::numeric),max((r->>'saleItemRecipeId')::numeric),count(*) FILTER(WHERE (r->>'saleItemRecipeId')::numeric<=0),count(*) FILTER(WHERE (r->>'recipeId')::numeric <0) FROM rows GROUP BY id ORDER BY min(fetched_at);
WITH docs AS (SELECT id,fetched_at,convert_from(payload_bytes,'UTF8')::jsonb j FROM raw_record WHERE fetcher_identity='ctb-sale-recipe-links' AND fetched_at>now()-interval '2 days'), rows AS (SELECT id,fetched_at,r FROM docs,jsonb_array_elements(j->'data') r) SELECT 'duplicate_counts',min(fetched_at),count(*),count(distinct r),count(distinct r->>'saleItemStockCode'),count(distinct r->>'recipeId') FROM rows GROUP BY id,r->>'saleItemRecipeId' HAVING count(*)>1 ORDER BY min(fetched_at);
SELECT 'refresh_schema',table_name,string_agg(column_name,', ' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND (table_name like '%queue%' OR table_name like '%projection%' OR table_name like '%inventory_parent%') GROUP BY table_name;
ROLLBACK;

-- landed
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'pending',projection_kind,count(*) FILTER(WHERE requested_generation>published_generation),max(last_published_at),max(last_failure_type) FROM dated_projection_state GROUP BY 2;
SELECT 'receipt_pending',requested_generation,published_generation,last_failure_type,last_published_at FROM receipt_evidence_projection_state;
SELECT 'daily_sales',c.trading_date,c.source_system,c.total_sales,c.net_total,c.gst_total,r.total_sales,r.authoritative_source FROM canonical_daily_sales c LEFT JOIN resolved_daily_sales r USING(trading_date) WHERE c.superseded_at IS NULL AND c.trading_date BETWEEN '2026-12-01' AND '2026-12-07' ORDER BY 2,3;
SELECT 'lines',trading_date,count(*),sum(amount),count(*) FILTER(WHERE sale_number IS NULL),count(*) FILTER(WHERE total_tax IS NULL) FROM canonical_sale_item WHERE superseded_at IS NULL AND trading_date BETWEEN '2026-12-01' AND '2026-12-07' GROUP BY 2 ORDER BY 2;
SELECT 'resolved_lines',trading_date,count(*),sum(amount) FROM resolved_sale_line WHERE trading_date BETWEEN '2026-12-01' AND '2026-12-07' GROUP BY 2 ORDER BY 2;
SELECT 'payments',trading_date,count(*),sum(amount),sum(tip),sum(payment_count) FROM canonical_payment WHERE superseded_at IS NULL AND trading_date BETWEEN '2026-12-01' AND '2026-12-07' GROUP BY 2 ORDER BY 2;
SELECT 'resolved_payments',trading_date,sum(amount),sum(tip),sum(payment_count) FROM resolved_payment_day WHERE trading_date BETWEEN '2026-12-01' AND '2026-12-07' GROUP BY 2 ORDER BY 2;
SELECT 'last_link_versions',count(*),count(*) FILTER(WHERE sale_item_recipe_id<0),count(*) FILTER(WHERE recipe_id<0),max(recorded_at),count(*) FILTER(WHERE lightspeed_product_id IS NOT NULL AND sale_item_recipe_id<0) FROM canonical_sale_recipe_link WHERE superseded_at IS NULL;
WITH docs AS (SELECT id,fetched_at,convert_from(payload_bytes,'UTF8')::jsonb j FROM raw_record WHERE fetcher_identity='ctb-sale-recipe-links' AND fetched_at>now()-interval '4 days'), rows AS (SELECT id,fetched_at,r FROM docs,jsonb_array_elements(j->'data') r) SELECT 'signed_link_evidence',count(*),count(*) FILTER(WHERE (r->>'saleItemRecipeId')::int<0),count(*) FILTER(WHERE (r->>'saleItemRecipeId')::int=0),count(*) FILTER(WHERE (r->>'saleItemRecipeId')::int<0 AND (r->>'recipeId')::int<>-1),count(*) FILTER(WHERE (r->>'saleItemRecipeId')::int<0 AND (r->>'isRecipeActive')::boolean) FROM rows;
WITH rows AS (SELECT r FROM raw_record,jsonb_array_elements(convert_from(payload_bytes,'UTF8')::jsonb->'data') r WHERE fetcher_identity='ctb-sale-recipe-links' AND fetched_at>now()-interval '4 days'), ids AS (SELECT r->>'saleItemRecipeId' id,count(distinct r->>'saleItemStockCode') codes FROM rows WHERE (r->>'saleItemRecipeId')::int<0 GROUP BY 1) SELECT 'signed_identity_variation',count(*),count(*) FILTER(WHERE codes>1) FROM ids;
SELECT 'held_parents',observation_kind,count(*),count(distinct parent_id) FROM inventory_parent_capture WHERE ingestion_run_id='ce190dc9-4b39-403e-ac63-8151f267dbcd' GROUP BY 2;
SELECT 'held_prior_members',count(*) FROM canonical_stock_count c WHERE superseded_at IS NULL AND EXISTS(SELECT 1 FROM inventory_parent_capture p WHERE p.ingestion_run_id='ce190dc9-4b39-403e-ac63-8151f267dbcd' AND p.status='HELD' AND p.parent_id=c.stocktake_id);
ROLLBACK;

-- extra-evidence
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH held AS (SELECT id,parent_id FROM inventory_parent_capture WHERE ingestion_run_id='ce190dc9-4b39-403e-ac63-8151f267dbcd' AND status='HELD'), candidate AS (SELECT h.parent_id,(r->>'id')::int line_id FROM held h JOIN inventory_parent_capture_page p ON p.capture_id=h.id JOIN raw_record raw ON raw.id=p.raw_record_id CROSS JOIN LATERAL jsonb_array_elements(convert_from(raw.payload_bytes,'UTF8')::jsonb->'data') r), prior AS (SELECT c.stocktake_id parent_id,c.line_id FROM canonical_stock_count c JOIN held h ON h.parent_id=c.stocktake_id WHERE superseded_at IS NULL) SELECT 'held_membership', (SELECT count(*) FROM candidate) rows,(SELECT count(*) FROM (SELECT DISTINCT * FROM candidate) d) identities,(SELECT count(*) FROM prior) prior,(SELECT count(*) FROM prior p WHERE NOT EXISTS(SELECT 1 FROM candidate c WHERE c.parent_id=p.parent_id AND c.line_id=p.line_id)) missing_prior,(SELECT count(*) FROM (SELECT DISTINCT * FROM candidate) c WHERE NOT EXISTS(SELECT 1 FROM prior p WHERE p.parent_id=c.parent_id AND p.line_id=c.line_id)) new_members;
SELECT 'invoice_sibling',count(*),sum(line_total) FROM canonical_invoice_line WHERE superseded_at IS NULL AND invoice_number='5772205';
SELECT 'recent_invoices',count(*),sum(total_amount),min(invoice_date),max(invoice_date) FROM canonical_invoice WHERE superseded_at IS NULL AND recorded_at>now()-interval '7 days';
SELECT 'recent_invoice_lines',count(*),count(distinct invoice_logical_id),sum(line_total),min(invoice_date),max(invoice_date) FROM canonical_invoice_line WHERE superseded_at IS NULL AND recorded_at>now()-interval '7 days';
SELECT 'today_invoice',count(*),sum(line_total),count(distinct invoice_logical_id) FROM canonical_invoice_line WHERE superseded_at IS NULL AND raw_record_id IN (SELECT id FROM raw_record WHERE ingestion_run_id='bd1dbc02-f9e0-48b9-9385-504f1df39fab');
SELECT 'labour_current',measure,count(*),min(labour_date),max(labour_date),max(recorded_at) FROM canonical_labour_entry WHERE superseded_at IS NULL GROUP BY 2;
SELECT 'tanda_captures',count(*),max(started_at) FROM tanda_labour_capture;
SELECT 'reservation_current',count(*),min(reservation_at),max(reservation_at),max(recorded_at) FROM canonical_reservation WHERE superseded_at IS NULL;
SELECT 'recent_reservations',count(*),min(reservation_at),max(reservation_at) FROM canonical_reservation WHERE superseded_at IS NULL AND recorded_at>now()-interval '7 days';
SELECT 'review_current',count(*),max(reviewed_at),max(recorded_at) FROM canonical_review WHERE superseded_at IS NULL;
SELECT 'rule_schema',table_name,string_agg(column_name,', ' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name like '%rule%' GROUP BY table_name;
ROLLBACK;

-- final-evidence
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH incoming AS (SELECT r FROM raw_record,jsonb_array_elements(convert_from(payload_bytes,'UTF8')::jsonb->'data') r WHERE id='7540927b-5b69-4821-9413-9c108e408e1c' AND (r->>'saleItemRecipeId')::int>0) SELECT 'retained_positive_comparison',count(*),count(*) FILTER(WHERE c.id IS NULL),count(*) FILTER(WHERE c.id IS NOT NULL AND (c.sale_item_stock_code IS DISTINCT FROM r->>'saleItemStockCode' OR c.sale_item_stock_description IS DISTINCT FROM r->>'saleItemStockDescription' OR c.recipe_id IS DISTINCT FROM (r->>'recipeId')::int OR c.recipe_name IS DISTINCT FROM r->>'recipeName' OR c.recipe_folder_name IS DISTINCT FROM r->>'recipeFolderName' OR c.is_recipe_active IS DISTINCT FROM (r->>'isRecipeActive')::boolean)) FROM incoming LEFT JOIN canonical_sale_recipe_link c ON c.sale_item_recipe_id=(r->>'saleItemRecipeId')::int AND c.source_system='CTB' AND c.superseded_at IS NULL;
SELECT 'today_ctb_product_versions',count(*),count(distinct trading_date),min(trading_date),max(trading_date) FROM canonical_product_sales WHERE superseded_at IS NULL AND raw_record_id IN(SELECT id FROM raw_record WHERE ingestion_run_id='ce190dc9-4b39-403e-ac63-8151f267dbcd');
SELECT 'unresolved_running',source_system,connector_name,count(*),min(started_at) FROM ingestion_run WHERE status='RUNNING' GROUP BY 2,3;
SELECT 'held_invoice',state,attempt_count,automatic_retries,failure_type,original_raw_id,original_run_id FROM sftp_delivery_recovery WHERE state<>'COMPLETE';
ROLLBACK;

-- rule
BEGIN READ ONLY;
SELECT entity_type,field_key,strategy,custom_logic,source_priority FROM resolution_rule WHERE superseded_at IS NULL AND entity_type IN ('DailySales','daily_sales','DAILY_SALES');
SELECT DISTINCT entity_type,strategy,custom_logic FROM resolution_rule WHERE superseded_at IS NULL;
SELECT observation_kind,status,count(*) FROM inventory_parent_capture WHERE ingestion_run_id='ce190dc9-4b39-403e-ac63-8151f267dbcd' GROUP BY 1,2;
ROLLBACK;

-- stock-identity
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH held AS (SELECT id,parent_id FROM inventory_parent_capture WHERE ingestion_run_id='ce190dc9-4b39-403e-ac63-8151f267dbcd' AND status='HELD'), candidate AS (SELECT h.parent_id,(r->>'id')::int line_id,r->>'stockCode' stock_code,(r->>'stockId')::int stock_id FROM held h JOIN inventory_parent_capture_page p ON p.capture_id=h.id JOIN raw_record raw ON raw.id=p.raw_record_id CROSS JOIN LATERAL jsonb_array_elements(convert_from(raw.payload_bytes,'UTF8')::jsonb->'data') r), missing AS (SELECT c.* FROM canonical_stock_count c JOIN held h ON h.parent_id=c.stocktake_id WHERE superseded_at IS NULL AND NOT EXISTS(SELECT 1 FROM candidate n WHERE n.parent_id=c.stocktake_id AND n.line_id=c.line_id)) SELECT 'missing_member_identity',count(*),count(*) FILTER(WHERE line_id<0),count(*) FILTER(WHERE line_id>0),count(*) FILTER(WHERE EXISTS(SELECT 1 FROM candidate n WHERE n.parent_id=missing.stocktake_id AND n.stock_code IS NOT DISTINCT FROM missing.stock_code AND n.stock_id IS NOT DISTINCT FROM missing.stock_id)) same_stock_under_other_id FROM missing;
ROLLBACK;

-- stock-value
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH held AS (SELECT id,parent_id FROM inventory_parent_capture WHERE ingestion_run_id='ce190dc9-4b39-403e-ac63-8151f267dbcd' AND status='HELD'), candidate AS (SELECT DISTINCT h.parent_id,(r->>'id')::int line_id,nullif(replace(r->>'qtyCount',',',''),'')::numeric quantity,nullif(replace(r->>'subTotal',',',''),'')::numeric line_value,nullif(replace(r->>'stocktakeDetailCost',',',''),'')::numeric unit_cost FROM held h JOIN inventory_parent_capture_page p ON p.capture_id=h.id JOIN raw_record raw ON raw.id=p.raw_record_id CROSS JOIN LATERAL jsonb_array_elements(convert_from(raw.payload_bytes,'UTF8')::jsonb->'data') r), prior AS (SELECT c.* FROM canonical_stock_count c JOIN held h ON h.parent_id=c.stocktake_id WHERE superseded_at IS NULL), missing AS (SELECT p.* FROM prior p WHERE NOT EXISTS(SELECT 1 FROM candidate c WHERE c.parent_id=p.stocktake_id AND c.line_id=p.line_id)) SELECT 'missing_value',count(*),count(*) FILTER(WHERE quantity_on_hand IS NULL),count(*) FILTER(WHERE quantity_on_hand<>0),count(*) FILTER(WHERE line_value IS NULL),count(*) FILTER(WHERE line_value<>0),sum(line_value) FROM missing UNION ALL SELECT 'retained_member_changes',count(*),count(*) FILTER(WHERE c.quantity IS DISTINCT FROM p.quantity_on_hand),count(*) FILTER(WHERE c.unit_cost IS DISTINCT FROM p.unit_cost),count(*) FILTER(WHERE c.line_value IS DISTINCT FROM p.line_value),NULL::bigint,NULL::numeric FROM candidate c JOIN prior p ON c.parent_id=p.stocktake_id AND c.line_id=p.line_id;
ROLLBACK;
