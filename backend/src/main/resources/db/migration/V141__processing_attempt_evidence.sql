CREATE TABLE processing_runtime_observation (
  id uuid PRIMARY KEY,
  observed_at timestamptz(6) NOT NULL,
  git_revision varchar(40),
  build_version varchar(100),
  git_dirty boolean,
  configuration_sha256 varchar(64) NOT NULL
);
CREATE TABLE scheduled_definition_observation (
  id uuid PRIMARY KEY,
  runtime_id uuid NOT NULL REFERENCES processing_runtime_observation(id),
  schedule varchar(20) NOT NULL CHECK (schedule IN ('CTB_PULL','TANDA_PULL','CTB_SFTP')),
  observed_at timestamptz(6) NOT NULL,
  enabled boolean NOT NULL,
  cron varchar(100) NOT NULL,
  zone varchar(100) NOT NULL,
  UNIQUE(runtime_id,schedule)
);
CREATE INDEX scheduled_definition_window ON scheduled_definition_observation(schedule,observed_at,id);
CREATE TABLE scheduled_admission_event (
  id uuid PRIMARY KEY,
  definition_id uuid NOT NULL REFERENCES scheduled_definition_observation(id),
  observed_at timestamptz(6) NOT NULL,
  due_at timestamptz(6),
  trigger_kind varchar(10) NOT NULL CHECK(trigger_kind IN ('CRON','STARTUP','MANUAL')),
  decision varchar(10) NOT NULL CHECK(decision IN ('ADMITTED','OVERLAP')),
  run_id uuid NOT NULL REFERENCES ingestion_run(id),
  CHECK(trigger_kind='CRON' OR due_at IS NULL)
);
CREATE INDEX scheduled_admission_window ON scheduled_admission_event(definition_id,due_at,observed_at,id);
CREATE TABLE projection_attempt (
  id uuid PRIMARY KEY,
  runtime_id uuid NOT NULL REFERENCES processing_runtime_observation(id),
  projection_kind varchar(30) NOT NULL CHECK(projection_kind IN ('PAYMENTS','SALE_ITEMS','DELETED_SALES','RESERVATIONS','RECEIPT_EVIDENCE')),
  trading_date date,
  target_generation bigint NOT NULL CHECK(target_generation>0),
  started_at timestamptz(6) NOT NULL,
  CHECK((projection_kind='RECEIPT_EVIDENCE')=(trading_date IS NULL))
);
CREATE INDEX projection_attempt_window ON projection_attempt(started_at,id);
CREATE INDEX projection_attempt_target ON projection_attempt(projection_kind,trading_date,target_generation,started_at);
CREATE TABLE projection_attempt_outcome (
  attempt_id uuid PRIMARY KEY REFERENCES projection_attempt(id),
  outcome varchar(20) NOT NULL CHECK(outcome IN ('ACKNOWLEDGED','FAILED','NOT_REQUIRED')),
  recorded_at timestamptz(6) NOT NULL,
  failure_type varchar(50),
  CHECK((outcome='FAILED')=(failure_type IS NOT NULL))
);
CREATE FUNCTION processing_evidence_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Processing evidence is append-only';
END $$;
DO $$
DECLARE evidence_table text;
BEGIN
  FOREACH evidence_table IN ARRAY ARRAY['processing_runtime_observation','scheduled_definition_observation','scheduled_admission_event','projection_attempt','projection_attempt_outcome'] LOOP
    EXECUTE format('CREATE TRIGGER processing_evidence_append_only BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION processing_evidence_immutable()',evidence_table);
    EXECUTE format('CREATE TRIGGER processing_evidence_no_truncate BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION processing_evidence_immutable()',evidence_table);
  END LOOP;
END $$;
INSERT INTO permission(id,department,seniority,resource,can_read,can_write)
VALUES(gen_random_uuid(),'ALL','OWNER','processing.attempt-evidence',true,false);
