CREATE TABLE ctb_revenue_recovery_attempt (
    id uuid PRIMARY KEY,
    capture_id uuid NOT NULL REFERENCES ctb_revenue_capture(id),
    actor_id uuid NOT NULL,
    requested_at timestamp(6) with time zone NOT NULL,
    manifest_sha256 varchar(64) NOT NULL,
    outcome varchar(32) NOT NULL CHECK (outcome IN ('REQUESTED','PUBLISHED','HELD','STALE','FAILED'))
);

ALTER TABLE ingestion_failure ADD COLUMN failure_scopes jsonb;
