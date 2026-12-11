ALTER TABLE resolution_rule ADD COLUMN agreement_tolerance_percent numeric(7,4)
    CHECK (agreement_tolerance_percent >= 0 AND agreement_tolerance_percent <= 100);

UPDATE resolution_rule
   SET superseded_at = now(),
       superseded_by = 'owner-decision-2026-12-11'
 WHERE entity_type = 'daily_sales'
   AND field_key = 'daily_sales'
   AND superseded_at IS NULL;

INSERT INTO resolution_rule (
    id, entity_type, field_key, strategy, custom_logic, source_priority,
    agreement_tolerance, agreement_tolerance_percent, actor_email, recorded_at)
SELECT gen_random_uuid(), 'daily_sales', 'daily_sales', 'priority', NULL,
       '["LIGHTSPEED", "LIGHTSPEED_PAYMENTS", "CTB"]'::jsonb,
       50.0000, 1.0000, 'owner-decision-2026-12-11', now()
 WHERE EXISTS (
       SELECT 1 FROM resolution_rule
        WHERE entity_type = 'daily_sales'
          AND field_key = 'daily_sales'
          AND superseded_by = 'owner-decision-2026-12-11');

CREATE INDEX idx_canonical_sale_item_cash_out_day
    ON canonical_sale_item (trading_date)
    WHERE superseded_at IS NULL AND upper(btrim(category_name)) = 'CASH OUT';
