CREATE TABLE inventory_parent_capture (
    id uuid PRIMARY KEY,
    source_system varchar(255) NOT NULL CHECK (source_system='CTB'),
    observation_kind varchar(5) NOT NULL CHECK (observation_kind IN ('COUNT','WASTE')),
    parent_id integer NOT NULL CHECK (parent_id>0),
    ingestion_run_id uuid NOT NULL REFERENCES ingestion_run(id),
    first_raw_id uuid NOT NULL REFERENCES raw_record(id),
    header_raw_id uuid REFERENCES raw_record(id),
    captured_from timestamp(6) with time zone NOT NULL,
    captured_to timestamp(6) with time zone NOT NULL,
    manifest_sha256 char(64) NOT NULL,
    status varchar(16) NOT NULL CHECK (status IN ('CAPTURED','PUBLISHED','HELD')),
    qualification varchar(200),
    CHECK ((observation_kind='COUNT')=(header_raw_id IS NOT NULL)),
    CHECK (captured_to>=captured_from),
    UNIQUE (source_system,observation_kind,parent_id,first_raw_id)
);
CREATE INDEX idx_inventory_parent_capture_order
    ON inventory_parent_capture(source_system,observation_kind,parent_id,captured_to)
    WHERE status='PUBLISHED';
CREATE TABLE inventory_parent_capture_page (
    capture_id uuid NOT NULL REFERENCES inventory_parent_capture(id),
    page_ordinal integer NOT NULL CHECK (page_ordinal>=0),
    raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    PRIMARY KEY(capture_id,page_ordinal),
    UNIQUE(capture_id,raw_record_id)
);
