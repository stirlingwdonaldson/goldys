CREATE TABLE canonical_staff_shift (
    id                   uuid                        PRIMARY KEY,
    logical_entity_id    uuid                        NOT NULL,
    source_system        varchar(255)                NOT NULL,
    source_record_ref    varchar(512)                NOT NULL,
    raw_record_id        uuid                        NOT NULL REFERENCES raw_record(id),
    status               varchar(16)                 NOT NULL,
    on_leave             boolean                     NOT NULL,
    staff_ref            varchar(255),
    staff_name           varchar(255),
    department           varchar(255),
    shift_date           date                        NOT NULL,
    shift_start          timestamp(6) with time zone,
    shift_end            timestamp(6) with time zone,
    hours                numeric(10,4),
    paid_break_minutes   numeric(10,2),
    unpaid_break_minutes numeric(10,2),
    breaks               jsonb                       NOT NULL,
    roster_ref           varchar(512),
    valid_from           timestamp(6) with time zone NOT NULL,
    valid_to             timestamp(6) with time zone,
    recorded_at          timestamp(6) with time zone NOT NULL,
    superseded_at        timestamp(6) with time zone,
    CONSTRAINT canonical_staff_shift_status_check CHECK (status IN ('ROSTERED','PENDING','APPROVED'))
);
CREATE UNIQUE INDEX uq_staff_shift_current_source_fact
    ON canonical_staff_shift (source_system, source_record_ref) WHERE superseded_at IS NULL;
CREATE INDEX idx_staff_shift_current_date
    ON canonical_staff_shift (shift_date) WHERE superseded_at IS NULL;

CREATE TABLE resolved_staff_shift (
    source_record_ref    varchar(512)                PRIMARY KEY,
    trading_date         date                        NOT NULL,
    status               varchar(16)                 NOT NULL,
    on_leave             boolean                     NOT NULL,
    staff_ref            varchar(255),
    staff_name           varchar(255),
    department           varchar(255),
    shift_start          timestamp(6) with time zone,
    shift_end            timestamp(6) with time zone,
    hours                numeric(10,4),
    paid_break_minutes   numeric(10,2),
    unpaid_break_minutes numeric(10,2),
    breaks               jsonb                       NOT NULL,
    roster_ref           varchar(512),
    resolved_at          timestamp(6) with time zone NOT NULL
);
CREATE INDEX idx_resolved_staff_shift_date ON resolved_staff_shift (trading_date);

ALTER TABLE resolved_labour_day ADD COLUMN unapproved_hours numeric(14,4);

INSERT INTO permission (id, department, seniority, resource, can_read, can_write)
VALUES (gen_random_uuid(), 'ALL', 'OWNER', 'labour.shifts', true, false);
