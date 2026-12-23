CREATE TABLE canonical_stock_variance_report (
    id uuid PRIMARY KEY,
    logical_entity_id uuid NOT NULL,
    source_system varchar(255) NOT NULL,
    source_record_ref varchar(512) NOT NULL,
    raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    opening_date date NOT NULL,
    closing_date date NOT NULL,
    variance_total numeric(18,6) NOT NULL,
    content_sha256 char(64) NOT NULL,
    valid_from timestamp(6) with time zone NOT NULL,
    valid_to timestamp(6) with time zone,
    recorded_at timestamp(6) with time zone NOT NULL,
    superseded_at timestamp(6) with time zone,
    CONSTRAINT ck_stock_variance_report_dates CHECK (closing_date > opening_date)
);
CREATE UNIQUE INDEX uq_stock_variance_report_current_source_fact
    ON canonical_stock_variance_report (source_system, source_record_ref) WHERE superseded_at IS NULL;

CREATE TABLE canonical_stock_variance_line (
    report_id uuid NOT NULL REFERENCES canonical_stock_variance_report(id),
    stock_supplier_id integer NOT NULL,
    stock_code varchar(255),
    description varchar(512),
    category varchar(255),
    unit varchar(64),
    unit_cost numeric(18,6) NOT NULL,
    opening_count numeric(18,6) NOT NULL,
    purchased numeric(18,6) NOT NULL,
    sold numeric(18,6) NOT NULL,
    expected_count numeric(18,6) NOT NULL,
    closing_count numeric(18,6) NOT NULL,
    variance numeric(18,6) NOT NULL,
    variance_amount numeric(18,6) NOT NULL,
    PRIMARY KEY (report_id, stock_supplier_id)
);

ALTER TABLE inventory_observation_receipt
    DROP CONSTRAINT inventory_observation_receipt_observation_kind_check,
    ADD CONSTRAINT inventory_observation_receipt_observation_kind_check
        CHECK (observation_kind IN ('HEADER','COUNT','WASTE','STOCK_ORDER','VARIANCE'));
