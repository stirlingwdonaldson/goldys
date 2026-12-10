ALTER TABLE inventory_parent_capture ADD COLUMN content_sha256 char(64), ADD COLUMN held_at timestamp(6) with time zone;
CREATE INDEX idx_inventory_parent_capture_latest
    ON inventory_parent_capture(source_system,observation_kind,parent_id,captured_to);
CREATE TABLE inventory_parent_capture_observation (
    capture_id uuid NOT NULL REFERENCES inventory_parent_capture(id),
    ingestion_run_id uuid NOT NULL REFERENCES ingestion_run(id),
    first_raw_id uuid NOT NULL REFERENCES raw_record(id),
    observed_to timestamp(6) with time zone NOT NULL,
    PRIMARY KEY (capture_id,first_raw_id)
);
CREATE INDEX idx_inventory_parent_capture_observation_raw
    ON inventory_parent_capture_observation(first_raw_id);
