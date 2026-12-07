CREATE TABLE sftp_delivery_recovery (
 id uuid PRIMARY KEY,
 source_system text NOT NULL,
 processing_kind text NOT NULL,
 delivery_ref text NOT NULL,
 payload_sha256 text NOT NULL,
 state text NOT NULL CHECK (state IN ('READY','PROCESSING','HELD','DEFERRED','EXHAUSTED','ACK_PENDING','ACKNOWLEDGING','COMPLETE')),
 version bigint NOT NULL DEFAULT 0,
 attempt_count integer NOT NULL DEFAULT 0,
 automatic_retries integer NOT NULL DEFAULT 0,
 next_eligible_at timestamp(6) with time zone,
 failure_type text,
 original_raw_id uuid REFERENCES raw_record(id),
 original_run_id uuid REFERENCES ingestion_run(id),
 raw_id uuid REFERENCES raw_record(id),
 child_run_id uuid REFERENCES ingestion_run(id),
 processing_complete boolean NOT NULL DEFAULT false,
 manual_authorized boolean NOT NULL DEFAULT false,
 UNIQUE (source_system,processing_kind,delivery_ref,payload_sha256)
);
CREATE TABLE sftp_delivery_attempt (
 id uuid PRIMARY KEY,
 delivery_id uuid NOT NULL REFERENCES sftp_delivery_recovery(id),
 parent_poll_run_id uuid NOT NULL REFERENCES ingestion_run(id),
 child_run_id uuid REFERENCES ingestion_run(id),
 raw_id uuid REFERENCES raw_record(id),
 ordinal integer NOT NULL,
 manual boolean NOT NULL,
 phase text NOT NULL,
 outcome text,
 failure_type text,
 accepted_invoices integer,
 held_invoices integer,
 accepted_lines integer,
 held_lines integer,
 started_at timestamp(6) with time zone NOT NULL,
 completed_at timestamp(6) with time zone,
 UNIQUE (delivery_id,ordinal)
);
CREATE TABLE sftp_delivery_retry_authorization (
 id uuid PRIMARY KEY,
 delivery_id uuid NOT NULL REFERENCES sftp_delivery_recovery(id),
 expected_version bigint NOT NULL,
 actor_id uuid NOT NULL,
 reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 1000),
 created_at timestamp(6) with time zone NOT NULL
);
CREATE TABLE sftp_delivery_occurrence_hold (
 attempt_id uuid NOT NULL REFERENCES sftp_delivery_attempt(id),
 export_position integer NOT NULL,
 line_count integer NOT NULL,
 failure_type text NOT NULL,
 PRIMARY KEY(attempt_id,export_position)
);
CREATE FUNCTION protect_sftp_recovery_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME = 'sftp_delivery_attempt' AND TG_OP = 'UPDATE' THEN
  IF OLD.completed_at IS NULL THEN
   RETURN NEW;
  END IF;
 END IF;
 RAISE EXCEPTION 'SFTP recovery evidence is immutable';
END;
$$;
CREATE TRIGGER sftp_retry_authorization_immutable BEFORE UPDATE OR DELETE ON sftp_delivery_retry_authorization
 FOR EACH ROW EXECUTE FUNCTION protect_sftp_recovery_evidence();
CREATE TRIGGER sftp_occurrence_hold_immutable BEFORE UPDATE OR DELETE ON sftp_delivery_occurrence_hold
 FOR EACH ROW EXECUTE FUNCTION protect_sftp_recovery_evidence();
CREATE TRIGGER sftp_attempt_terminal_immutable BEFORE UPDATE OR DELETE ON sftp_delivery_attempt
 FOR EACH ROW EXECUTE FUNCTION protect_sftp_recovery_evidence();

CREATE TRIGGER sftp_retry_authorization_no_truncate BEFORE TRUNCATE ON sftp_delivery_retry_authorization
 FOR EACH STATEMENT EXECUTE FUNCTION protect_sftp_recovery_evidence();
CREATE TRIGGER sftp_occurrence_hold_no_truncate BEFORE TRUNCATE ON sftp_delivery_occurrence_hold
 FOR EACH STATEMENT EXECUTE FUNCTION protect_sftp_recovery_evidence();
CREATE TRIGGER sftp_attempt_no_truncate BEFORE TRUNCATE ON sftp_delivery_attempt
 FOR EACH STATEMENT EXECUTE FUNCTION protect_sftp_recovery_evidence();
