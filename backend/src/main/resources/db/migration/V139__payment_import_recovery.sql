CREATE TABLE ingestion_payment_rejection (
    payload_sha256 char(64) NOT NULL,
    row_number bigint NOT NULL CHECK (row_number = 0 OR row_number > 1),
    raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    reason varchar(64) NOT NULL,
    payment_date date,
    recorded_at timestamp(6) with time zone NOT NULL DEFAULT now(),
    PRIMARY KEY (payload_sha256, row_number)
);
CREATE INDEX ingestion_payment_rejection_date ON ingestion_payment_rejection(payment_date);

CREATE TABLE ingestion_payment_resolution (
    payload_sha256 char(64) PRIMARY KEY,
    original_raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    correction_raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    recorded_at timestamp(6) with time zone NOT NULL DEFAULT now()
);
