CREATE INDEX idx_canonical_payment_current_day ON canonical_payment (trading_date)
 WHERE superseded_at IS NULL;
CREATE INDEX idx_canonical_reservation_current_at ON canonical_reservation (reservation_at)
 WHERE superseded_at IS NULL;
CREATE INDEX idx_canonical_product_sales_current_day ON canonical_product_sales (trading_date)
 WHERE superseded_at IS NULL;
CREATE INDEX idx_ingestion_run_connector_latest
 ON ingestion_run (source_system, connector_name, started_at DESC, id DESC);
CREATE INDEX idx_raw_record_payload_sha256 ON raw_record (payload_sha256);
