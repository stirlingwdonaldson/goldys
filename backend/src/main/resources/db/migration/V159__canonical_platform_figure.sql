CREATE TABLE canonical_platform_figure (
    id uuid PRIMARY KEY,
    logical_entity_id uuid NOT NULL,
    source_system varchar(255) NOT NULL,
    source_record_ref varchar(512) NOT NULL,
    raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    report varchar(64) NOT NULL,
    metric varchar(64) NOT NULL,
    scope varchar(255) NOT NULL,
    period_kind varchar(16) NOT NULL CHECK (period_kind IN ('DAY','PERIOD','TO_DATE')),
    period_start date NOT NULL,
    period_end date NOT NULL,
    value numeric(18,6) NOT NULL,
    unit varchar(16) NOT NULL CHECK (unit IN ('AUD','RATIO','COUNT')),
    tax_basis varchar(16) NOT NULL
        CHECK (tax_basis IN ('INC_TAX','EX_TAX','TAX_ONLY','NOT_APPLICABLE','UNKNOWN')),
    captured_at timestamp(6) with time zone NOT NULL,
    valid_from timestamp(6) with time zone NOT NULL,
    valid_to timestamp(6) with time zone,
    recorded_at timestamp(6) with time zone NOT NULL,
    superseded_at timestamp(6) with time zone,
    CHECK (period_start <= period_end)
);
CREATE UNIQUE INDEX uq_platform_figure_current_source_fact
    ON canonical_platform_figure (source_system, source_record_ref) WHERE superseded_at IS NULL;
CREATE INDEX idx_platform_figure_current_period
    ON canonical_platform_figure (period_kind, period_start, period_end) WHERE superseded_at IS NULL;

INSERT INTO permission (id, department, seniority, resource, can_read, can_write)
VALUES (gen_random_uuid(), 'ALL', 'OWNER', 'platform.figures', true, false);
