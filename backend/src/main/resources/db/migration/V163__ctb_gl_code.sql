CREATE TABLE canonical_gl_code (
    id                uuid                     NOT NULL,
    logical_entity_id uuid                     NOT NULL,
    source_system     varchar(255)             NOT NULL,
    source_record_ref varchar(512)             NOT NULL,
    subject_kind      varchar(16)              NOT NULL,
    subject_key       varchar(512)             NOT NULL,
    gl_code           varchar(32)              NOT NULL,
    valid_from        timestamp(6) with time zone NOT NULL,
    valid_to          timestamp(6) with time zone,
    recorded_at       timestamp(6) with time zone NOT NULL,
    superseded_at     timestamp(6) with time zone,
    raw_record_id     uuid                     NOT NULL REFERENCES raw_record(id),
    CONSTRAINT canonical_gl_code_pkey PRIMARY KEY (id),
    CONSTRAINT canonical_gl_code_kind_check CHECK (subject_kind IN ('STOCK_ITEM', 'SUPPLIER'))
);

CREATE UNIQUE INDEX uq_canonical_gl_code_current_source_fact
    ON canonical_gl_code (source_system, source_record_ref) WHERE superseded_at IS NULL;
