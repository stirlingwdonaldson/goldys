ALTER TABLE invoice_ingest_flag
    ADD COLUMN accepted_at timestamp(6) with time zone,
    ADD COLUMN accepted_by uuid,
    ADD COLUMN acceptance_reason text,
    ADD COLUMN acceptance_raw_id uuid REFERENCES raw_record(id),
    ADD CONSTRAINT invoice_exception_acceptance_complete CHECK (
        (accepted_at IS NULL AND accepted_by IS NULL AND acceptance_reason IS NULL AND acceptance_raw_id IS NULL)
        OR (accepted_at IS NOT NULL AND accepted_by IS NOT NULL AND acceptance_reason IS NOT NULL AND acceptance_raw_id IS NOT NULL)
    );
INSERT INTO permission (id, department, seniority, resource, can_read, can_write)
VALUES (gen_random_uuid(), 'ALL', 'OWNER', 'invoice.review', true, true);
