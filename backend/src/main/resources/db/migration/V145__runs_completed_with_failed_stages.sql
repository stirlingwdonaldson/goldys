CREATE TEMP TABLE v145_stage_failure ON COMMIT DROP AS
SELECT DISTINCT ON (s.ingestion_run_id, s.stage)
  s.ingestion_run_id, r.source_system, s.stage, s.occurred_at
FROM ingestion_stage s
JOIN ingestion_run r ON r.id = s.ingestion_run_id
WHERE s.outcome = 'FAILED'
  AND r.status IN ('SUCCESS', 'NO_NEW_DATA')
  AND NOT EXISTS (
    SELECT 1 FROM ingestion_failure f
    WHERE f.ingestion_run_id = r.id AND NOT f.note)
  AND NOT EXISTS (
    SELECT 1 FROM ingestion_failure f
    WHERE f.ingestion_run_id = r.id AND f.failure_type = 'PROCESSING_' || s.stage || '_FAILED')
  AND NOT EXISTS (
    SELECT 1 FROM ingestion_failure f
    WHERE f.ingestion_run_id = r.id AND f.note
      AND (f.failure_type LIKE '%\_HELD' OR f.failure_type LIKE '%\_WITHHELD'))
  AND NOT EXISTS (
    SELECT 1 FROM ingestion_stage later
    WHERE later.ingestion_run_id = s.ingestion_run_id AND later.stage = s.stage
      AND later.outcome <> 'FAILED' AND later.occurred_at > s.occurred_at)
ORDER BY s.ingestion_run_id, s.stage, s.occurred_at;

INSERT INTO ingestion_failure(id, ingestion_run_id, source_system, failure_type, detail, occurred_at, note)
SELECT gen_random_uuid(), ingestion_run_id, source_system, 'PROCESSING_' || stage || '_FAILED',
  'Processing failed at ' || stage || '; the run was recorded SUCCESS before failed stages counted (V145)',
  occurred_at, false
FROM v145_stage_failure;

UPDATE ingestion_run r
SET status = CASE WHEN r.persisted_count > 0 THEN 'PARTIAL' ELSE 'FAILED' END,
    failure_summary = (
      SELECT count(*) || ' failure(s) recorded' FROM ingestion_failure f
      WHERE f.ingestion_run_id = r.id AND NOT f.note)
WHERE r.id IN (SELECT ingestion_run_id FROM v145_stage_failure);
