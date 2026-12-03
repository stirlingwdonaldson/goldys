CREATE TABLE receipt_evidence_projection_state (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    requested_generation bigint NOT NULL DEFAULT 0 CHECK (requested_generation >= 0),
    published_generation bigint NOT NULL DEFAULT 0 CHECK (published_generation >= 0 AND published_generation <= requested_generation),
    first_pending_at timestamp(6) with time zone,
    last_attempt_at timestamp(6) with time zone,
    attempt_count bigint NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    last_failure_type varchar(64),
    last_failure_generation bigint,
    last_published_at timestamp(6) with time zone
);

INSERT INTO receipt_evidence_projection_state (requested_generation, first_pending_at)
VALUES (1, CURRENT_TIMESTAMP);
