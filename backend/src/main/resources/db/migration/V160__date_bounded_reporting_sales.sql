CREATE FUNCTION resolved_reporting_sales_between(p_from date, p_to date)
RETURNS TABLE (trading_date date, product_name_key varchar(512), gross_amount numeric(14,4),
  net_amount numeric, authoritative_source text, sales_nature varchar)
LANGUAGE sql STABLE PARALLEL SAFE AS $$
WITH ctb_evidence AS (
 SELECT f.*, regexp_replace(btrim(regexp_replace(lower(product_name),'[^a-z0-9]+',' ','g')),'^new ','') AS name_key,
        CASE WHEN site_number IS NOT NULL AND nullif(btrim(stock_code),'') IS NOT NULL
             THEN 'site:' || site_number || ':code:' || length(stock_code) || ':' || stock_code END AS product_ref
 FROM source_product_sale_fact f WHERE superseded_at IS NULL AND source_system='CTB'
   AND f.trading_date BETWEEN p_from AND p_to
), tax_evidence AS (
 SELECT source_system, trading_date,
        name_key AS product_name_key,
        sum(amount) AS gross, sum(quantity_sold) AS quantity,
        CASE WHEN bool_and(amount IS NOT NULL AND tax_amount IS NOT NULL AND quantity_sold IS NOT NULL)
                  AND bool_and(site_number IS NOT NULL)
                  AND count(DISTINCT site_number)=1
             THEN sum(amount-tax_amount) END AS net,
        count(m.id)>0 AS source_policy,
        CASE WHEN bool_and(m.id IS NOT NULL) AND count(DISTINCT m.sales_nature)=1
             THEN min(m.sales_nature) ELSE 'UNKNOWN' END AS source_nature
 FROM ctb_evidence f
 LEFT JOIN LATERAL (
  SELECT r.id,r.sales_nature FROM product_reporting_mapping r
  WHERE r.scope='CTB_PRODUCT' AND r.source_system='CTB' AND r.entity_key=f.product_ref
    AND r.effective_from<=f.trading_date
  ORDER BY r.effective_from DESC,r.id DESC LIMIT 1
 ) m ON true
 GROUP BY 1,2,3
 UNION ALL
 SELECT source_system, trading_date,
        regexp_replace(btrim(regexp_replace(lower(item_name),'[^a-z0-9]+',' ','g')),'^new ','') AS product_name_key,
        sum(amount),sum(quantity_sold),
        CASE WHEN bool_and(amount IS NOT NULL AND total_tax IS NOT NULL)
                  AND bool_and(site_number IS NOT NULL)
                  AND count(DISTINCT site_number)=1
             THEN sum(amount-total_tax) END,false,null::varchar
 FROM resolved_sale_line WHERE source_system='LIGHTSPEED' AND trading_date BETWEEN p_from AND p_to
   AND trading_date IN (SELECT d.trading_date FROM resolved_product_sales d
     WHERE d.authoritative_source='LIGHTSPEED' AND d.trading_date BETWEEN p_from AND p_to)
 GROUP BY 1,2,3
)
SELECT s.trading_date,s.product_name_key,s.amount AS gross_amount,
       CASE WHEN t.gross=s.amount AND t.quantity=s.quantity_sold THEN t.net END AS net_amount,
       s.authoritative_source,
       CASE WHEN t.source_policy THEN
         CASE WHEN t.gross=s.amount AND t.quantity=s.quantity_sold THEN t.source_nature ELSE 'UNKNOWN' END
       ELSE coalesce(m.sales_nature,'UNKNOWN') END::varchar AS sales_nature
FROM resolved_product_sales s
LEFT JOIN tax_evidence t ON t.source_system=s.authoritative_source
 AND t.trading_date=s.trading_date AND t.product_name_key=s.product_name_key
LEFT JOIN LATERAL (
 SELECT r.sales_nature FROM product_reporting_mapping r
 WHERE r.scope='PRODUCT_NAME' AND r.source_system='RESOLVED'
   AND r.entity_key=s.product_name_key AND r.effective_from<=s.trading_date
 ORDER BY r.effective_from DESC,r.id DESC LIMIT 1
) m ON true
WHERE s.trading_date BETWEEN p_from AND p_to
$$;

CREATE FUNCTION resolved_reporting_cost_between(p_from date, p_to date)
RETURNS TABLE (trading_date date, product_name_key varchar(512), known_cost numeric,
  cost_lines bigint, costed_lines bigint)
LANGUAGE sql STABLE PARALLEL SAFE AS $$
WITH observations AS (
 SELECT f.*,
   regexp_replace(btrim(regexp_replace(lower(product_name),'[^a-z0-9]+',' ','g')),'^new ','') name_key,
   cost_per_unit IS NOT NULL AND quantity_sold IS NOT NULL AND total_food_cost IS NOT NULL
     AND cost_per_unit >= 0
     AND ((quantity_sold <> 0 AND cost_per_unit > 0) OR (quantity_sold=0 AND amount=0 AND total_food_cost=0))
     AND (amount=0 OR sign(amount)=sign(quantity_sold))
     AND (total_food_cost=0 OR sign(total_food_cost)=sign(quantity_sold))
     AND abs(quantity_sold*cost_per_unit-total_food_cost)<=0.01 AS cost_supported
 FROM source_product_sale_fact f WHERE superseded_at IS NULL AND source_system='CTB'
   AND f.trading_date BETWEEN p_from AND p_to
), totals AS (
 SELECT trading_date,name_key,sum(amount) gross,sum(quantity_sold) quantity,
   bool_and(amount IS NOT NULL AND quantity_sold IS NOT NULL AND site_number IS NOT NULL)
     AND count(DISTINCT site_number)=1 AS qualified_scope,
   count(*) cost_lines,count(*) FILTER (WHERE cost_supported) costed_lines,
   sum(total_food_cost) FILTER (WHERE cost_supported) known_cost
 FROM observations GROUP BY trading_date,name_key
)
SELECT s.trading_date,s.product_name_key,t.known_cost,t.cost_lines,t.costed_lines
FROM resolved_product_sales s JOIN totals t ON t.trading_date=s.trading_date AND t.name_key=s.product_name_key
WHERE s.authoritative_source='CTB' AND t.qualified_scope AND t.gross=s.amount AND t.quantity=s.quantity_sold
  AND s.trading_date BETWEEN p_from AND p_to
$$;

CREATE INDEX idx_canonical_sale_item_current_day ON canonical_sale_item (trading_date)
 WHERE superseded_at IS NULL;
CREATE INDEX idx_source_product_sale_fact_current_day ON source_product_sale_fact (trading_date)
 WHERE superseded_at IS NULL;
