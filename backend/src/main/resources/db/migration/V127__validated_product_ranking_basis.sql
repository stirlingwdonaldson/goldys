-- Ranking tax evidence is source-qualified and validated before alias aggregation.
-- Do not loosen classification/cost gates or change their existing reporting views.
CREATE VIEW resolved_product_ranking_basis AS
WITH ctb AS (
 SELECT source_system,trading_date,
   regexp_replace(btrim(regexp_replace(lower(product_name),'[^a-z0-9]+',' ','g')),'^new ','') product_name_key,
   sum(amount) gross,sum(quantity_sold) quantity,
   CASE WHEN bool_and(amount IS NOT NULL AND tax_amount IS NOT NULL
       AND quantity_sold IS NOT NULL AND site_number IS NOT NULL
       AND amount*quantity_sold>=0 AND amount*tax_amount>=0
       AND abs(tax_amount)<=abs(amount))
       AND count(DISTINCT site_number)=1
     THEN sum(amount-tax_amount) END net
 FROM source_product_sale_fact
 WHERE superseded_at IS NULL AND source_system='CTB'
 GROUP BY 1,2,3
)
SELECT s.trading_date,s.product_name_key,s.authoritative_source,
 CASE WHEN s.authoritative_source='CTB' AND c.gross=s.amount AND c.quantity=s.quantity_sold
   THEN c.net END net_amount
FROM resolved_product_sales s
LEFT JOIN ctb c ON c.source_system=s.authoritative_source
 AND c.trading_date=s.trading_date AND c.product_name_key=s.product_name_key;
