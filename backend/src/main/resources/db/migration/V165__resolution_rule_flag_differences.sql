ALTER TABLE resolution_rule ADD COLUMN flag_differences boolean NOT NULL DEFAULT true;

UPDATE resolution_rule
   SET superseded_at = now(),
       superseded_by = 'owner-decision-2026-12-22'
 WHERE entity_type = 'daily_sales'
   AND field_key = 'daily_sales'
   AND strategy = 'priority'
   AND source_priority ->> 0 = 'LIGHTSPEED'
   AND superseded_at IS NULL;

INSERT INTO resolution_rule (
    id, entity_type, field_key, strategy, custom_logic, source_priority,
    agreement_tolerance, agreement_tolerance_percent, flag_differences, actor_email, recorded_at)
SELECT gen_random_uuid(), entity_type, field_key, strategy, custom_logic, source_priority,
       agreement_tolerance, agreement_tolerance_percent, false, 'owner-decision-2026-12-22',
       superseded_at
  FROM resolution_rule
 WHERE entity_type = 'daily_sales'
   AND field_key = 'daily_sales'
   AND superseded_by = 'owner-decision-2026-12-22';
