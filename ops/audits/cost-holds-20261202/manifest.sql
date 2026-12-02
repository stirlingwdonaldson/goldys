WITH observations AS (
 SELECT f.*,
 regexp_replace(btrim(regexp_replace(lower(product_name),'[^a-z0-9]+',' ','g')),'^new ','') name_key,
 CASE WHEN site_number IS NOT NULL AND nullif(btrim(stock_code),'') IS NOT NULL
 THEN 'site:' || site_number || ':code:' || length(stock_code) || ':' || stock_code END product_ref,
 cost_per_unit IS NOT NULL AND quantity_sold IS NOT NULL AND total_food_cost IS NOT NULL
 AND cost_per_unit>=0
 AND ((quantity_sold<>0 AND cost_per_unit>0) OR (quantity_sold=0 AND amount=0 AND total_food_cost=0))
 AND (amount=0 OR sign(amount)=sign(quantity_sold))
 AND (total_food_cost=0 OR sign(total_food_cost)=sign(quantity_sold))
 AND abs(quantity_sold*cost_per_unit-total_food_cost)<=0.01 cost_supported
 FROM source_product_sale_fact f
 WHERE superseded_at IS NULL AND source_system='CTB'
 AND trading_date BETWEEN DATE '{from_date}' AND DATE '{to_date}'
), totals AS (
 SELECT trading_date,name_key,sum(amount) gross,sum(quantity_sold) quantity,
 bool_and(amount IS NOT NULL AND quantity_sold IS NOT NULL AND site_number IS NOT NULL)
 AND count(DISTINCT site_number)=1 qualified_scope
 FROM observations GROUP BY 1,2
)
SELECT f.id::text version_id, f.raw_record_id::text raw_record_id, f.source_record_ref,
 f.source_system, f.trading_date, f.product_ref, f.site_number, f.stock_code,
 f.name_key, f.quantity_sold::text quantity, f.amount::text gross,
 f.tax_amount::text tax, f.cost_per_unit::text unit_cost, f.total_food_cost::text total_cost,
 f.cost_supported,
 t.qualified_scope,
 s.authoritative_source selected_source,
 (s.authoritative_source='CTB' AND t.qualified_scope AND t.gross=s.gross_amount
 AND t.quantity=p.quantity_sold) alias_eligible,
 s.net_amount::text selected_net, s.sales_nature,
 coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'scope',m.scope,
 'source_system',m.source_system,'entity_key',m.entity_key,
 'effective_from',m.effective_from,'sales_nature',m.sales_nature) ORDER BY m.id)
 FROM product_reporting_mapping m
 WHERE m.effective_from<=f.trading_date AND
 ((m.scope='CTB_PRODUCT' AND m.source_system='CTB' AND m.entity_key=f.product_ref)
 OR (m.scope='PRODUCT_NAME' AND m.source_system='RESOLVED' AND m.entity_key=f.name_key))), '[]'::jsonb) policies
FROM observations f JOIN totals t USING(trading_date,name_key)
LEFT JOIN resolved_reporting_sales s ON s.trading_date=f.trading_date AND s.product_name_key=f.name_key
LEFT JOIN resolved_product_sales p ON p.trading_date=f.trading_date AND p.product_name_key=f.name_key
ORDER BY f.trading_date,f.product_ref NULLS FIRST,f.id
LIMIT 50001
