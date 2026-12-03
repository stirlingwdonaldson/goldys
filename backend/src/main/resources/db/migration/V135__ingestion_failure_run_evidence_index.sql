CREATE INDEX idx_ingestion_failure_run_evidence
    ON ingestion_failure (ingestion_run_id, occurred_at, id);
