-- Nullable on historical rules: the documented default remains 0.01 without rewriting evidence.
ALTER TABLE resolution_rule ADD COLUMN agreement_tolerance numeric(14,4)
    CHECK (agreement_tolerance >= 0);
-- Applied policy belongs to the disposable result so provenance remains correct during rule lag.
ALTER TABLE resolved_daily_sales ADD COLUMN applied_tolerance numeric(14,4)
    CHECK (applied_tolerance >= 0);
