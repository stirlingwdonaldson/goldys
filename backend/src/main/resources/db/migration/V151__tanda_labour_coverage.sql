ALTER TABLE canonical_labour_entry DROP CONSTRAINT labour_measure_valid;
ALTER TABLE canonical_labour_entry ADD CONSTRAINT labour_measure_valid
  CHECK (measure IN ('COMBINED', 'ROSTER', 'WORKED', 'LEAVE'));

ALTER TABLE resolved_labour_day ADD COLUMN incomplete_shift_count integer NOT NULL DEFAULT 0;
ALTER TABLE resolved_labour_day ADD COLUMN incomplete_roster_count integer NOT NULL DEFAULT 0;

CREATE TABLE tanda_labour_capture_withdrawal (
    capture_id uuid NOT NULL REFERENCES tanda_labour_capture(id),
    source_record_ref varchar(255) NOT NULL,
    canonical_entry_id uuid NOT NULL REFERENCES canonical_labour_entry(id),
    labour_date date NOT NULL,
    measure varchar(20) NOT NULL,
    PRIMARY KEY (capture_id, source_record_ref)
);
