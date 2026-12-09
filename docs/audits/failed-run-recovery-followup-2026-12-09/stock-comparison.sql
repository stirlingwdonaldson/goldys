SELECT jsonb_build_object('section', 'snapshot', 'data', coalesce(jsonb_agg(t), '[]'::jsonb)) FROM (SELECT now() captured_at,current_setting('transaction_read_only') read_only,current_setting('default_transaction_read_only') default_read_only) t;
SELECT jsonb_build_object('section', 'parents', 'data', coalesce(jsonb_agg(t), '[]'::jsonb)) FROM (WITH captures AS MATERIALIZED (
 SELECT * FROM inventory_parent_capture WHERE ingestion_run_id='9d8dcdfa-71b9-4f53-a1a4-2dcf442b06fc' AND status='HELD' AND observation_kind='COUNT'
), pages AS MATERIALIZED (
 SELECT c.id capture_id,c.parent_id,c.header_raw_id,p.page_ordinal,r.id raw_id,r.payload_sha256,r.payload_byte_length,
 octet_length(r.payload_bytes) actual_length,encode(sha256(r.payload_bytes),'hex') actual_hash,
 convert_from(r.payload_bytes,'UTF8')::json payload
 FROM captures c JOIN inventory_parent_capture_page p ON p.capture_id=c.id JOIN raw_record r ON r.id=p.raw_record_id
), headers AS MATERIALIZED (
 SELECT c.id capture_id,j->>'stocktakeDate' source_date,h.stocktake_date prior_date,
 (j->>'stocktakeId')::integer parent_id,
 (j->>'totalStockValue')::numeric source_header_value,h.total_stock_value prior_header_value
 FROM captures c JOIN raw_record r ON r.id=c.header_raw_id CROSS JOIN LATERAL jsonb_array_elements(convert_from(r.payload_bytes,'UTF8')::jsonb->'data') j
 LEFT JOIN canonical_stocktake h ON h.source_system='CTB' AND h.stocktake_id=c.parent_id AND h.superseded_at IS NULL
 WHERE (j->>'stocktakeId')::integer=c.parent_id
), observed AS MATERIALIZED (
 SELECT p.capture_id,p.parent_id,p.raw_id,p.page_ordinal,(j->>'id')::integer line_id,j,
 (j->>'qtyCount')::numeric quantity,(j->>'stocktakeDetailCost')::numeric cost,(j->>'subTotal')::numeric value
 FROM pages p CROSS JOIN LATERAL json_array_elements(p.payload->'data') j
), members AS MATERIALIZED (
 SELECT DISTINCT ON(capture_id,line_id) * FROM observed ORDER BY capture_id,line_id,page_ordinal
), prior AS MATERIALIZED (
 SELECT s.* FROM canonical_stock_count s JOIN captures c ON c.parent_id=s.stocktake_id WHERE s.source_system='CTB' AND s.superseded_at IS NULL
), compared AS (
 SELECT coalesce(m.parent_id,p.stocktake_id) parent_id,coalesce(m.line_id,p.line_id) line_id,
 m.raw_id observed_raw_id,p.raw_record_id prior_raw_id,p.id prior_version_id,
 m.quantity::text new_quantity,p.quantity_on_hand::text old_quantity,m.cost::text new_cost,p.unit_cost::text old_cost,m.value::text new_value,p.line_value::text old_value,
 CASE WHEN p.id IS NULL THEN 'ADDED' WHEN m.raw_id IS NULL THEN 'MISSING'
 WHEN ROW(round(m.quantity,4),round(m.cost,4),round(m.value,4)) IS DISTINCT FROM ROW(p.quantity_on_hand,p.unit_cost,p.line_value)
 OR ROW((m.j->>'stockId')::integer,m.j->>'stockCode',m.j->>'stockUnitOfMeasurementName',m.j->>'supplierName',m.j->>'stocktakeAreaName',(m.j->>'recipeId')::integer,
 regexp_replace(btrim(regexp_replace(lower(coalesce(m.j->>'stockDesc','')),'[^a-z0-9]+',' ','g')),'^new ',''))
 IS DISTINCT FROM ROW(p.stock_id,p.stock_code,p.unit_of_measurement_name,p.supplier_name,p.area_name,p.recipe_id,p.product_name_key)
 THEN 'CHANGED_FIELDS' ELSE 'UNCHANGED_FIELDS' END comparison,
 ARRAY_REMOVE(ARRAY[
 CASE WHEN round(m.quantity,4) IS DISTINCT FROM p.quantity_on_hand THEN 'quantity' END,
 CASE WHEN round(m.cost,4) IS DISTINCT FROM p.unit_cost THEN 'unit_cost' END,
 CASE WHEN round(m.value,4) IS DISTINCT FROM p.line_value THEN 'line_value' END],NULL) changed_measures
 FROM members m FULL JOIN prior p ON p.stocktake_id=m.parent_id AND p.line_id=m.line_id
) SELECT c.id capture_id,c.parent_id,c.manifest_sha256,c.header_raw_id,h.source_date,h.prior_date,h.source_header_value,h.prior_header_value,
 h.source_date IN (h.prior_date::text,to_char(h.prior_date,'FMDay, FMDD FMMonth YYYY')) header_date_matches,
 (SELECT count(*) FROM pages p WHERE p.capture_id=c.id) pages,
 (SELECT count(*) FROM observed o WHERE o.capture_id=c.id) occurrences,
 (SELECT count(*) FROM members m WHERE m.capture_id=c.id) members,
 (SELECT count(*) FROM prior p WHERE p.stocktake_id=c.parent_id) prior_members,
 (SELECT count(*) FROM prior p WHERE p.stocktake_id=c.parent_id AND p.counted_date IS DISTINCT FROM h.prior_date) prior_date_mismatches,
 (SELECT jsonb_object_agg(comparison,n) FROM (SELECT comparison,count(*) n FROM compared x WHERE x.parent_id=c.parent_id GROUP BY comparison)t) comparisons
 FROM captures c JOIN headers h ON h.capture_id=c.id ORDER BY c.parent_id) t;
SELECT jsonb_build_object('section', 'pages', 'data', coalesce(jsonb_agg(t), '[]'::jsonb)) FROM (WITH captures AS MATERIALIZED (
 SELECT * FROM inventory_parent_capture WHERE ingestion_run_id='9d8dcdfa-71b9-4f53-a1a4-2dcf442b06fc' AND status='HELD' AND observation_kind='COUNT'
), pages AS MATERIALIZED (
 SELECT c.id capture_id,c.parent_id,c.header_raw_id,p.page_ordinal,r.id raw_id,r.payload_sha256,r.payload_byte_length,
 octet_length(r.payload_bytes) actual_length,encode(sha256(r.payload_bytes),'hex') actual_hash,
 convert_from(r.payload_bytes,'UTF8')::json payload
 FROM captures c JOIN inventory_parent_capture_page p ON p.capture_id=c.id JOIN raw_record r ON r.id=p.raw_record_id
), headers AS MATERIALIZED (
 SELECT c.id capture_id,j->>'stocktakeDate' source_date,h.stocktake_date prior_date,
 (j->>'stocktakeId')::integer parent_id,
 (j->>'totalStockValue')::numeric source_header_value,h.total_stock_value prior_header_value
 FROM captures c JOIN raw_record r ON r.id=c.header_raw_id CROSS JOIN LATERAL jsonb_array_elements(convert_from(r.payload_bytes,'UTF8')::jsonb->'data') j
 LEFT JOIN canonical_stocktake h ON h.source_system='CTB' AND h.stocktake_id=c.parent_id AND h.superseded_at IS NULL
 WHERE (j->>'stocktakeId')::integer=c.parent_id
), observed AS MATERIALIZED (
 SELECT p.capture_id,p.parent_id,p.raw_id,p.page_ordinal,(j->>'id')::integer line_id,j,
 (j->>'qtyCount')::numeric quantity,(j->>'stocktakeDetailCost')::numeric cost,(j->>'subTotal')::numeric value
 FROM pages p CROSS JOIN LATERAL json_array_elements(p.payload->'data') j
), members AS MATERIALIZED (
 SELECT DISTINCT ON(capture_id,line_id) * FROM observed ORDER BY capture_id,line_id,page_ordinal
), prior AS MATERIALIZED (
 SELECT s.* FROM canonical_stock_count s JOIN captures c ON c.parent_id=s.stocktake_id WHERE s.source_system='CTB' AND s.superseded_at IS NULL
), compared AS (
 SELECT coalesce(m.parent_id,p.stocktake_id) parent_id,coalesce(m.line_id,p.line_id) line_id,
 m.raw_id observed_raw_id,p.raw_record_id prior_raw_id,p.id prior_version_id,
 m.quantity::text new_quantity,p.quantity_on_hand::text old_quantity,m.cost::text new_cost,p.unit_cost::text old_cost,m.value::text new_value,p.line_value::text old_value,
 CASE WHEN p.id IS NULL THEN 'ADDED' WHEN m.raw_id IS NULL THEN 'MISSING'
 WHEN ROW(round(m.quantity,4),round(m.cost,4),round(m.value,4)) IS DISTINCT FROM ROW(p.quantity_on_hand,p.unit_cost,p.line_value)
 OR ROW((m.j->>'stockId')::integer,m.j->>'stockCode',m.j->>'stockUnitOfMeasurementName',m.j->>'supplierName',m.j->>'stocktakeAreaName',(m.j->>'recipeId')::integer,
 regexp_replace(btrim(regexp_replace(lower(coalesce(m.j->>'stockDesc','')),'[^a-z0-9]+',' ','g')),'^new ',''))
 IS DISTINCT FROM ROW(p.stock_id,p.stock_code,p.unit_of_measurement_name,p.supplier_name,p.area_name,p.recipe_id,p.product_name_key)
 THEN 'CHANGED_FIELDS' ELSE 'UNCHANGED_FIELDS' END comparison,
 ARRAY_REMOVE(ARRAY[
 CASE WHEN round(m.quantity,4) IS DISTINCT FROM p.quantity_on_hand THEN 'quantity' END,
 CASE WHEN round(m.cost,4) IS DISTINCT FROM p.unit_cost THEN 'unit_cost' END,
 CASE WHEN round(m.value,4) IS DISTINCT FROM p.line_value THEN 'line_value' END],NULL) changed_measures
 FROM members m FULL JOIN prior p ON p.stocktake_id=m.parent_id AND p.line_id=m.line_id
) SELECT capture_id,parent_id,page_ordinal,raw_id,payload_sha256,payload_byte_length,actual_length=payload_byte_length AND actual_hash=payload_sha256 integrity_ok,
 (payload->>'totalCount')::integer advertised,json_array_length(payload->'data') occurrences FROM pages ORDER BY parent_id,page_ordinal) t;
SELECT jsonb_build_object('section', 'duplicates', 'data', coalesce(jsonb_agg(t), '[]'::jsonb)) FROM (WITH captures AS MATERIALIZED (
 SELECT * FROM inventory_parent_capture WHERE ingestion_run_id='9d8dcdfa-71b9-4f53-a1a4-2dcf442b06fc' AND status='HELD' AND observation_kind='COUNT'
), pages AS MATERIALIZED (
 SELECT c.id capture_id,c.parent_id,c.header_raw_id,p.page_ordinal,r.id raw_id,r.payload_sha256,r.payload_byte_length,
 octet_length(r.payload_bytes) actual_length,encode(sha256(r.payload_bytes),'hex') actual_hash,
 convert_from(r.payload_bytes,'UTF8')::json payload
 FROM captures c JOIN inventory_parent_capture_page p ON p.capture_id=c.id JOIN raw_record r ON r.id=p.raw_record_id
), headers AS MATERIALIZED (
 SELECT c.id capture_id,j->>'stocktakeDate' source_date,h.stocktake_date prior_date,
 (j->>'stocktakeId')::integer parent_id,
 (j->>'totalStockValue')::numeric source_header_value,h.total_stock_value prior_header_value
 FROM captures c JOIN raw_record r ON r.id=c.header_raw_id CROSS JOIN LATERAL jsonb_array_elements(convert_from(r.payload_bytes,'UTF8')::jsonb->'data') j
 LEFT JOIN canonical_stocktake h ON h.source_system='CTB' AND h.stocktake_id=c.parent_id AND h.superseded_at IS NULL
 WHERE (j->>'stocktakeId')::integer=c.parent_id
), observed AS MATERIALIZED (
 SELECT p.capture_id,p.parent_id,p.raw_id,p.page_ordinal,(j->>'id')::integer line_id,j,
 (j->>'qtyCount')::numeric quantity,(j->>'stocktakeDetailCost')::numeric cost,(j->>'subTotal')::numeric value
 FROM pages p CROSS JOIN LATERAL json_array_elements(p.payload->'data') j
), members AS MATERIALIZED (
 SELECT DISTINCT ON(capture_id,line_id) * FROM observed ORDER BY capture_id,line_id,page_ordinal
), prior AS MATERIALIZED (
 SELECT s.* FROM canonical_stock_count s JOIN captures c ON c.parent_id=s.stocktake_id WHERE s.source_system='CTB' AND s.superseded_at IS NULL
), compared AS (
 SELECT coalesce(m.parent_id,p.stocktake_id) parent_id,coalesce(m.line_id,p.line_id) line_id,
 m.raw_id observed_raw_id,p.raw_record_id prior_raw_id,p.id prior_version_id,
 m.quantity::text new_quantity,p.quantity_on_hand::text old_quantity,m.cost::text new_cost,p.unit_cost::text old_cost,m.value::text new_value,p.line_value::text old_value,
 CASE WHEN p.id IS NULL THEN 'ADDED' WHEN m.raw_id IS NULL THEN 'MISSING'
 WHEN ROW(round(m.quantity,4),round(m.cost,4),round(m.value,4)) IS DISTINCT FROM ROW(p.quantity_on_hand,p.unit_cost,p.line_value)
 OR ROW((m.j->>'stockId')::integer,m.j->>'stockCode',m.j->>'stockUnitOfMeasurementName',m.j->>'supplierName',m.j->>'stocktakeAreaName',(m.j->>'recipeId')::integer,
 regexp_replace(btrim(regexp_replace(lower(coalesce(m.j->>'stockDesc','')),'[^a-z0-9]+',' ','g')),'^new ',''))
 IS DISTINCT FROM ROW(p.stock_id,p.stock_code,p.unit_of_measurement_name,p.supplier_name,p.area_name,p.recipe_id,p.product_name_key)
 THEN 'CHANGED_FIELDS' ELSE 'UNCHANGED_FIELDS' END comparison,
 ARRAY_REMOVE(ARRAY[
 CASE WHEN round(m.quantity,4) IS DISTINCT FROM p.quantity_on_hand THEN 'quantity' END,
 CASE WHEN round(m.cost,4) IS DISTINCT FROM p.unit_cost THEN 'unit_cost' END,
 CASE WHEN round(m.value,4) IS DISTINCT FROM p.line_value THEN 'line_value' END],NULL) changed_measures
 FROM members m FULL JOIN prior p ON p.stocktake_id=m.parent_id AND p.line_id=m.line_id
) SELECT capture_id,line_id,count(*) occurrences,count(DISTINCT j::jsonb) distinct_json_values,count(DISTINCT j::text) distinct_original_texts FROM observed GROUP BY 1,2 HAVING count(*)>1 ORDER BY 1,2) t;
SELECT jsonb_build_object('section', 'differences', 'data', coalesce(jsonb_agg(t), '[]'::jsonb)) FROM (WITH captures AS MATERIALIZED (
 SELECT * FROM inventory_parent_capture WHERE ingestion_run_id='9d8dcdfa-71b9-4f53-a1a4-2dcf442b06fc' AND status='HELD' AND observation_kind='COUNT'
), pages AS MATERIALIZED (
 SELECT c.id capture_id,c.parent_id,c.header_raw_id,p.page_ordinal,r.id raw_id,r.payload_sha256,r.payload_byte_length,
 octet_length(r.payload_bytes) actual_length,encode(sha256(r.payload_bytes),'hex') actual_hash,
 convert_from(r.payload_bytes,'UTF8')::json payload
 FROM captures c JOIN inventory_parent_capture_page p ON p.capture_id=c.id JOIN raw_record r ON r.id=p.raw_record_id
), headers AS MATERIALIZED (
 SELECT c.id capture_id,j->>'stocktakeDate' source_date,h.stocktake_date prior_date,
 (j->>'stocktakeId')::integer parent_id,
 (j->>'totalStockValue')::numeric source_header_value,h.total_stock_value prior_header_value
 FROM captures c JOIN raw_record r ON r.id=c.header_raw_id CROSS JOIN LATERAL jsonb_array_elements(convert_from(r.payload_bytes,'UTF8')::jsonb->'data') j
 LEFT JOIN canonical_stocktake h ON h.source_system='CTB' AND h.stocktake_id=c.parent_id AND h.superseded_at IS NULL
 WHERE (j->>'stocktakeId')::integer=c.parent_id
), observed AS MATERIALIZED (
 SELECT p.capture_id,p.parent_id,p.raw_id,p.page_ordinal,(j->>'id')::integer line_id,j,
 (j->>'qtyCount')::numeric quantity,(j->>'stocktakeDetailCost')::numeric cost,(j->>'subTotal')::numeric value
 FROM pages p CROSS JOIN LATERAL json_array_elements(p.payload->'data') j
), members AS MATERIALIZED (
 SELECT DISTINCT ON(capture_id,line_id) * FROM observed ORDER BY capture_id,line_id,page_ordinal
), prior AS MATERIALIZED (
 SELECT s.* FROM canonical_stock_count s JOIN captures c ON c.parent_id=s.stocktake_id WHERE s.source_system='CTB' AND s.superseded_at IS NULL
), compared AS (
 SELECT coalesce(m.parent_id,p.stocktake_id) parent_id,coalesce(m.line_id,p.line_id) line_id,
 m.raw_id observed_raw_id,p.raw_record_id prior_raw_id,p.id prior_version_id,
 m.quantity::text new_quantity,p.quantity_on_hand::text old_quantity,m.cost::text new_cost,p.unit_cost::text old_cost,m.value::text new_value,p.line_value::text old_value,
 CASE WHEN p.id IS NULL THEN 'ADDED' WHEN m.raw_id IS NULL THEN 'MISSING'
 WHEN ROW(round(m.quantity,4),round(m.cost,4),round(m.value,4)) IS DISTINCT FROM ROW(p.quantity_on_hand,p.unit_cost,p.line_value)
 OR ROW((m.j->>'stockId')::integer,m.j->>'stockCode',m.j->>'stockUnitOfMeasurementName',m.j->>'supplierName',m.j->>'stocktakeAreaName',(m.j->>'recipeId')::integer,
 regexp_replace(btrim(regexp_replace(lower(coalesce(m.j->>'stockDesc','')),'[^a-z0-9]+',' ','g')),'^new ',''))
 IS DISTINCT FROM ROW(p.stock_id,p.stock_code,p.unit_of_measurement_name,p.supplier_name,p.area_name,p.recipe_id,p.product_name_key)
 THEN 'CHANGED_FIELDS' ELSE 'UNCHANGED_FIELDS' END comparison,
 ARRAY_REMOVE(ARRAY[
 CASE WHEN round(m.quantity,4) IS DISTINCT FROM p.quantity_on_hand THEN 'quantity' END,
 CASE WHEN round(m.cost,4) IS DISTINCT FROM p.unit_cost THEN 'unit_cost' END,
 CASE WHEN round(m.value,4) IS DISTINCT FROM p.line_value THEN 'line_value' END],NULL) changed_measures
 FROM members m FULL JOIN prior p ON p.stocktake_id=m.parent_id AND p.line_id=m.line_id
) SELECT * FROM compared WHERE comparison<>'UNCHANGED_FIELDS' ORDER BY parent_id,line_id) t;
SELECT jsonb_build_object('section', 'summary', 'data', coalesce(jsonb_agg(t), '[]'::jsonb)) FROM (WITH captures AS MATERIALIZED (
 SELECT * FROM inventory_parent_capture WHERE ingestion_run_id='9d8dcdfa-71b9-4f53-a1a4-2dcf442b06fc' AND status='HELD' AND observation_kind='COUNT'
), pages AS MATERIALIZED (
 SELECT c.id capture_id,c.parent_id,c.header_raw_id,p.page_ordinal,r.id raw_id,r.payload_sha256,r.payload_byte_length,
 octet_length(r.payload_bytes) actual_length,encode(sha256(r.payload_bytes),'hex') actual_hash,
 convert_from(r.payload_bytes,'UTF8')::json payload
 FROM captures c JOIN inventory_parent_capture_page p ON p.capture_id=c.id JOIN raw_record r ON r.id=p.raw_record_id
), headers AS MATERIALIZED (
 SELECT c.id capture_id,j->>'stocktakeDate' source_date,h.stocktake_date prior_date,
 (j->>'stocktakeId')::integer parent_id,
 (j->>'totalStockValue')::numeric source_header_value,h.total_stock_value prior_header_value
 FROM captures c JOIN raw_record r ON r.id=c.header_raw_id CROSS JOIN LATERAL jsonb_array_elements(convert_from(r.payload_bytes,'UTF8')::jsonb->'data') j
 LEFT JOIN canonical_stocktake h ON h.source_system='CTB' AND h.stocktake_id=c.parent_id AND h.superseded_at IS NULL
 WHERE (j->>'stocktakeId')::integer=c.parent_id
), observed AS MATERIALIZED (
 SELECT p.capture_id,p.parent_id,p.raw_id,p.page_ordinal,(j->>'id')::integer line_id,j,
 (j->>'qtyCount')::numeric quantity,(j->>'stocktakeDetailCost')::numeric cost,(j->>'subTotal')::numeric value
 FROM pages p CROSS JOIN LATERAL json_array_elements(p.payload->'data') j
), members AS MATERIALIZED (
 SELECT DISTINCT ON(capture_id,line_id) * FROM observed ORDER BY capture_id,line_id,page_ordinal
), prior AS MATERIALIZED (
 SELECT s.* FROM canonical_stock_count s JOIN captures c ON c.parent_id=s.stocktake_id WHERE s.source_system='CTB' AND s.superseded_at IS NULL
), compared AS (
 SELECT coalesce(m.parent_id,p.stocktake_id) parent_id,coalesce(m.line_id,p.line_id) line_id,
 m.raw_id observed_raw_id,p.raw_record_id prior_raw_id,p.id prior_version_id,
 m.quantity::text new_quantity,p.quantity_on_hand::text old_quantity,m.cost::text new_cost,p.unit_cost::text old_cost,m.value::text new_value,p.line_value::text old_value,
 CASE WHEN p.id IS NULL THEN 'ADDED' WHEN m.raw_id IS NULL THEN 'MISSING'
 WHEN ROW(round(m.quantity,4),round(m.cost,4),round(m.value,4)) IS DISTINCT FROM ROW(p.quantity_on_hand,p.unit_cost,p.line_value)
 OR ROW((m.j->>'stockId')::integer,m.j->>'stockCode',m.j->>'stockUnitOfMeasurementName',m.j->>'supplierName',m.j->>'stocktakeAreaName',(m.j->>'recipeId')::integer,
 regexp_replace(btrim(regexp_replace(lower(coalesce(m.j->>'stockDesc','')),'[^a-z0-9]+',' ','g')),'^new ',''))
 IS DISTINCT FROM ROW(p.stock_id,p.stock_code,p.unit_of_measurement_name,p.supplier_name,p.area_name,p.recipe_id,p.product_name_key)
 THEN 'CHANGED_FIELDS' ELSE 'UNCHANGED_FIELDS' END comparison,
 ARRAY_REMOVE(ARRAY[
 CASE WHEN round(m.quantity,4) IS DISTINCT FROM p.quantity_on_hand THEN 'quantity' END,
 CASE WHEN round(m.cost,4) IS DISTINCT FROM p.unit_cost THEN 'unit_cost' END,
 CASE WHEN round(m.value,4) IS DISTINCT FROM p.line_value THEN 'line_value' END],NULL) changed_measures
 FROM members m FULL JOIN prior p ON p.stocktake_id=m.parent_id AND p.line_id=m.line_id
) SELECT comparison,count(*) members FROM compared GROUP BY 1 ORDER BY 1) t;