CREATE TABLE weekly_report_snapshot (
 id uuid PRIMARY KEY,
 report_from date NOT NULL,
 report_to date NOT NULL,
 generated_at timestamp(6) with time zone NOT NULL,
 definition_version varchar(100) NOT NULL,
 calculation_version varchar(100) NOT NULL,
 report_json text NOT NULL,
 required_resources text NOT NULL,
 workbook_bytes bytea NOT NULL,
 workbook_sha256 char(64) NOT NULL,
 created_by varchar(255) NOT NULL,
 CHECK (report_to >= report_from)
);
CREATE TABLE weekly_report_issue (
 id uuid PRIMARY KEY,
 draft_id uuid NOT NULL UNIQUE REFERENCES weekly_report_snapshot(id),
 prior_issue_id uuid UNIQUE REFERENCES weekly_report_issue(id),
 correction_reason varchar(2000),
 issued_at timestamp(6) with time zone NOT NULL,
 issued_by varchar(255) NOT NULL,
 CHECK ((prior_issue_id IS NULL AND correction_reason IS NULL)
     OR (prior_issue_id IS NOT NULL AND correction_reason IS NOT NULL AND length(trim(correction_reason)) > 0))
);
CREATE INDEX weekly_report_issue_history ON weekly_report_issue(issued_at DESC, id);
CREATE FUNCTION reject_weekly_report_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'Retained weekly reports are immutable';
END;
$$;
CREATE TRIGGER weekly_report_snapshot_immutable BEFORE UPDATE OR DELETE ON weekly_report_snapshot
 FOR EACH ROW EXECUTE FUNCTION reject_weekly_report_mutation();
CREATE TRIGGER weekly_report_issue_immutable BEFORE UPDATE OR DELETE ON weekly_report_issue
 FOR EACH ROW EXECUTE FUNCTION reject_weekly_report_mutation();
INSERT INTO permission(id,department,seniority,resource,can_read,can_write)
 VALUES(gen_random_uuid(),'ALL','OWNER','weekly-report.issuance',true,true);
CREATE TRIGGER weekly_report_snapshot_no_truncate BEFORE TRUNCATE ON weekly_report_snapshot
 FOR EACH STATEMENT EXECUTE FUNCTION reject_weekly_report_mutation();
CREATE TRIGGER weekly_report_issue_no_truncate BEFORE TRUNCATE ON weekly_report_issue
 FOR EACH STATEMENT EXECUTE FUNCTION reject_weekly_report_mutation();
