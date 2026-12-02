-- Legacy facts remain unordered: never fabricate a source revision from capture time.
ALTER TABLE canonical_labour_entry ADD COLUMN source_updated_at timestamp(6) with time zone;
ALTER TABLE canonical_labour_entry ADD COLUMN native_team_id varchar(255);
ALTER TABLE canonical_labour_entry ADD COLUMN team_updated_at timestamp(6) with time zone;

CREATE TABLE tanda_labour_capture (
    id uuid PRIMARY KEY,
    generation bigserial UNIQUE NOT NULL,
    from_date date NOT NULL,
    worked_to date NOT NULL,
    roster_to date NOT NULL,
    venue_zone varchar(80) NOT NULL,
    started_at timestamp(6) with time zone NOT NULL DEFAULT now(),
    completed_at timestamp(6) with time zone,
    ingestion_run_id uuid REFERENCES ingestion_run(id),
    installation_scope varchar(255),
    status varchar(20) NOT NULL CHECK (status IN ('CAPTURING','READY','PUBLISHED','HELD')),
    qualification varchar(255),
    CHECK (from_date <= worked_to AND worked_to <= roster_to)
);

CREATE TABLE tanda_labour_capture_page (
    capture_id uuid NOT NULL REFERENCES tanda_labour_capture(id),
    request_ordinal integer NOT NULL CHECK (request_ordinal >= 0),
    page_number integer NOT NULL CHECK (page_number BETWEEN 1 AND 1000),
    raw_record_id uuid NOT NULL UNIQUE REFERENCES raw_record(id),
    payload_sha256 char(64) NOT NULL,
    request_ref varchar(512) NOT NULL,
    PRIMARY KEY (capture_id, request_ordinal, page_number)
);

-- Membership is the exact published observation set; no absence/deletion authority is inferred.
CREATE TABLE tanda_labour_capture_member (
    capture_id uuid NOT NULL REFERENCES tanda_labour_capture(id),
    source_record_ref varchar(255) NOT NULL,
    canonical_entry_id uuid NOT NULL REFERENCES canonical_labour_entry(id),
    raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    labour_date date NOT NULL,
    measure varchar(20) NOT NULL,
    source_updated_at timestamp(6) with time zone NOT NULL,
    native_team_id varchar(255) NOT NULL,
    team_updated_at timestamp(6) with time zone NOT NULL,
    PRIMARY KEY (capture_id, source_record_ref)
);
CREATE INDEX tanda_labour_capture_publication ON tanda_labour_capture(generation) WHERE status='PUBLISHED';

-- Date projection reads are bounded by their affected dates, including moved-from dates.
CREATE INDEX idx_labour_current_date ON canonical_labour_entry(labour_date) WHERE superseded_at IS NULL;
