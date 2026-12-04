CREATE TABLE ingestion_incident_resolution (
  failed_run_id uuid PRIMARY KEY REFERENCES ingestion_run(id),
  recovery_run_id uuid NOT NULL REFERENCES ingestion_run(id),
  failed_raw_id uuid NOT NULL REFERENCES raw_record(id),
  recovery_raw_id uuid NOT NULL REFERENCES raw_record(id),
  actor_id uuid NOT NULL,
  recorded_at timestamptz(6) NOT NULL DEFAULT now(),
  CHECK (failed_run_id <> recovery_run_id)
);
CREATE FUNCTION ingestion_resolution_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Ingestion incident resolutions are append-only';
END $$;
CREATE TRIGGER ingestion_resolution_append_only BEFORE UPDATE OR DELETE ON ingestion_incident_resolution
FOR EACH ROW EXECUTE FUNCTION ingestion_resolution_immutable();

CREATE TABLE ingestion_companion_evidence (
  raw_id uuid PRIMARY KEY REFERENCES raw_record(id),
  parent_raw_id uuid NOT NULL REFERENCES raw_record(id),
  CHECK (raw_id <> parent_raw_id)
);
CREATE INDEX ingestion_companion_parent ON ingestion_companion_evidence(parent_raw_id);
-- Recover only explicit links written by the receipt importer; malformed evidence stays unlinked.
DO $$
DECLARE scope_record record; parent_id uuid;
BEGIN
  FOR scope_record IN SELECT id, payload_bytes FROM raw_record
    WHERE source_system='LIGHTSPEED'
      AND fetcher_identity IN ('lightspeed-receipt-mapping-scope','lightspeed-sales-feed-scope')
      AND content_type='application/json' AND payload_byte_length < 100000
  LOOP
    BEGIN
      parent_id := (convert_from(scope_record.payload_bytes,'UTF8')::jsonb->>'payloadRawId')::uuid;
      INSERT INTO ingestion_companion_evidence(raw_id,parent_raw_id)
        SELECT scope_record.id,id FROM raw_record WHERE id=parent_id AND source_system='LIGHTSPEED'
          AND fetcher_identity IN ('lightspeed-receipt-mapping','lightspeed-sales-feed');
    EXCEPTION WHEN invalid_text_representation OR character_not_in_repertoire THEN
      CONTINUE;
    END;
  END LOOP;
END $$;
ALTER TABLE ingestion_run ADD COLUMN deferred_count integer;
ALTER TABLE ingestion_run ADD COLUMN processed_count integer;

INSERT INTO permission(id, department, seniority, resource, can_read, can_write)
VALUES (gen_random_uuid(), 'ALL', 'OWNER', 'ingestion.incident-resolution', true, true);
