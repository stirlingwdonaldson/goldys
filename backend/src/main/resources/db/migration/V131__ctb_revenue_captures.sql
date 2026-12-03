CREATE TABLE ctb_revenue_capture (
    id uuid PRIMARY KEY,
    ingestion_run_id uuid NOT NULL REFERENCES ingestion_run(id),
    first_raw_id uuid NOT NULL REFERENCES raw_record(id),
    captured_from timestamp(6) with time zone NOT NULL,
    captured_to timestamp(6) with time zone NOT NULL,
    since_date date,
    status varchar(16) NOT NULL CHECK (status IN ('CAPTURED','PUBLISHED','HELD','STALE')),
    qualification varchar(200),
    manifest_sha256 char(64) NOT NULL,
    UNIQUE NULLS NOT DISTINCT (first_raw_id, since_date)
);
CREATE TABLE ctb_revenue_capture_page (
    capture_id uuid NOT NULL REFERENCES ctb_revenue_capture(id),
    page_ordinal integer NOT NULL CHECK (page_ordinal >= 0),
    raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    PRIMARY KEY (capture_id, page_ordinal),
    UNIQUE (capture_id, raw_record_id)
);
CREATE TABLE ctb_revenue_capture_row (
    capture_id uuid NOT NULL,
    page_ordinal integer NOT NULL,
    row_ordinal integer NOT NULL CHECK (row_ordinal >= 0),
    revenue_id bigint NOT NULL,
    trading_date date NOT NULL,
    total_sales numeric NOT NULL,
    gst_total numeric NOT NULL,
    net_total numeric NOT NULL,
    PRIMARY KEY (capture_id, revenue_id),
    UNIQUE (capture_id, page_ordinal, row_ordinal),
    FOREIGN KEY (capture_id, page_ordinal) REFERENCES ctb_revenue_capture_page(capture_id, page_ordinal)
);
CREATE TABLE ctb_revenue_publication (
    capture_id uuid NOT NULL REFERENCES ctb_revenue_capture(id),
    trading_date date NOT NULL,
    canonical_version_id uuid NOT NULL REFERENCES canonical_daily_sales(id),
    PRIMARY KEY (capture_id, trading_date)
);
CREATE INDEX ctb_revenue_capture_publication_order ON ctb_revenue_capture(captured_to) WHERE status='PUBLISHED';
