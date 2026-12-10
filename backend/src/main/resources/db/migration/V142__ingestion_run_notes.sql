-- Holds, qualifications and coverage gaps are notes: retained evidence that never makes a run
-- PARTIAL or FAILED. Genuine fetch/processing failures keep note = false.
ALTER TABLE ingestion_failure ADD COLUMN note boolean NOT NULL DEFAULT false;

UPDATE ingestion_failure SET note = true
WHERE failure_type IN (
  'SALE_ITEM_METADATA_UNOBSERVED',
  'RECEIPT_EVIDENCE_UNVERIFIED',
  'INVOICE_IDENTITY_WITHHELD',
  'INVOICE_REVISION_WITHHELD',
  'INVENTORY_PARENT_CAPTURE_HELD',
  'PAYMENT_ROWS_QUARANTINED',
  'PAYMENT_REVISION_HELD',
  'DAILY_SALES_EMPTY_UNVERIFIED',
  'PDF_ENRICHMENT_INCOMPLETE',
  'SFTP_DELIVERY_HELD');

-- The CANONICALIZED stage failure written alongside a classified invoice hold restated that hold.
UPDATE ingestion_failure f SET note = true
WHERE f.failure_type = 'PROCESSING_CANONICALIZED_FAILED'
  AND EXISTS (
    SELECT 1 FROM ingestion_failure h
    WHERE h.ingestion_run_id = f.ingestion_run_id
      AND h.failure_type IN ('INVOICE_IDENTITY_WITHHELD', 'INVOICE_REVISION_WITHHELD'));

-- SFTP poll wrappers failed only because their child invoice delivery was held.
UPDATE ingestion_failure f SET note = true
FROM ingestion_run w
WHERE f.ingestion_run_id = w.id
  AND w.connector_name = 'ctb-sftp'
  AND f.failure_type = 'SFTP_PROCESSING_FAILED'
  AND EXISTS (
    SELECT 1 FROM ingestion_run c
    JOIN ingestion_failure h ON h.ingestion_run_id = c.id
    WHERE c.connector_name = 'ctb-invoices'
      AND c.started_at BETWEEN w.started_at AND coalesce(w.completed_at, w.started_at) + interval '1 minute'
      AND h.failure_type IN ('INVOICE_IDENTITY_WITHHELD', 'INVOICE_REVISION_WITHHELD'))
  AND NOT EXISTS (
    SELECT 1 FROM ingestion_run c
    JOIN ingestion_failure o ON o.ingestion_run_id = c.id
    WHERE c.connector_name = 'ctb-invoices'
      AND c.started_at BETWEEN w.started_at AND coalesce(w.completed_at, w.started_at) + interval '1 minute'
      AND o.failure_type NOT IN (
        'INVOICE_IDENTITY_WITHHELD', 'INVOICE_REVISION_WITHHELD', 'PROCESSING_CANONICALIZED_FAILED'));

-- Runs whose recorded problems are all notes completed; their notes stay attached.
UPDATE ingestion_run r
SET status = CASE
      WHEN r.persisted_count > 0 OR coalesce(r.processed_count, 0) > 0 THEN 'SUCCESS'
      ELSE 'NO_NEW_DATA' END,
    failure_summary = NULL
WHERE r.status IN ('PARTIAL', 'FAILED')
  AND EXISTS (SELECT 1 FROM ingestion_failure f WHERE f.ingestion_run_id = r.id)
  AND NOT EXISTS (
    SELECT 1 FROM ingestion_failure f WHERE f.ingestion_run_id = r.id AND NOT f.note);

CREATE INDEX idx_ingestion_failure_run_note ON ingestion_failure (ingestion_run_id, note);
