
ALTER TABLE resolution_rule ADD COLUMN agreement_tolerance numeric(14,4)
    CHECK (agreement_tolerance >= 0);

ALTER TABLE resolved_daily_sales ADD COLUMN applied_tolerance numeric(14,4)
    CHECK (applied_tolerance >= 0);
