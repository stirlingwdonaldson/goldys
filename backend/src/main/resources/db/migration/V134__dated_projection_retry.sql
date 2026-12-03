CREATE TABLE dated_projection_state (
 projection_kind varchar(32) NOT NULL CHECK (projection_kind IN ('PAYMENTS','SALE_ITEMS','DELETED_SALES','RESERVATIONS')),
 trading_date date NOT NULL,
 requested_generation bigint NOT NULL CHECK (requested_generation > 0),
 published_generation bigint NOT NULL DEFAULT 0 CHECK (published_generation >= 0 AND published_generation <= requested_generation),
 first_pending_at timestamp(6) with time zone,
 last_attempt_at timestamp(6) with time zone,
 attempt_count bigint NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
 last_failure_type varchar(64),
 last_failure_generation bigint,
 last_published_at timestamp(6) with time zone,
 CHECK ((requested_generation>published_generation AND first_pending_at IS NOT NULL)
     OR (requested_generation=published_generation AND first_pending_at IS NULL)),
 CHECK (last_failure_generation IS NULL OR (last_failure_generation>0 AND last_failure_generation<=requested_generation)),
 PRIMARY KEY(projection_kind,trading_date)
);
CREATE INDEX dated_projection_pending ON dated_projection_state(projection_kind,last_attempt_at,first_pending_at,trading_date)
 WHERE requested_generation > published_generation;
