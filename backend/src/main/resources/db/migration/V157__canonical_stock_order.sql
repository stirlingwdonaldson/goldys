-- CTB stock-order headers (StockOrder/SearchStockOrders). Header-only: CTB exposes no order
-- lines through any known endpoint, so quantities are not modelled. Logical identity is
-- (source_system, stock_order_id); a changed later observation (e.g. WAIT_FOR_PDF_INV ->
-- INVOICE_SENT) supersedes the current version rather than updating it.
CREATE TABLE canonical_stock_order (
    id uuid PRIMARY KEY,
    logical_entity_id uuid NOT NULL,
    source_system varchar(255) NOT NULL,
    source_record_ref varchar(512) NOT NULL,
    raw_record_id uuid NOT NULL REFERENCES raw_record(id),
    stock_order_id integer NOT NULL,
    stock_order_no varchar(255),
    order_date date NOT NULL,
    supplier_id integer,
    supplier_name varchar(512),
    status varchar(64),
    order_total numeric(14,4),
    invoice_reference_no varchar(255),
    proforma_invoice_id integer,
    is_credit_note boolean,
    is_template boolean,
    valid_from timestamp(6) with time zone NOT NULL,
    valid_to timestamp(6) with time zone,
    recorded_at timestamp(6) with time zone NOT NULL,
    superseded_at timestamp(6) with time zone
);
CREATE UNIQUE INDEX uq_stock_order_current_source_fact
    ON canonical_stock_order (source_system, source_record_ref) WHERE superseded_at IS NULL;
CREATE UNIQUE INDEX uq_stock_order_current_identity
    ON canonical_stock_order (source_system, stock_order_id) WHERE superseded_at IS NULL;
CREATE INDEX idx_stock_order_current_date
    ON canonical_stock_order (order_date) WHERE superseded_at IS NULL;

-- Stock-order headers share the inventory processing receipts so an older raw page processed
-- after a newer one cannot regress the current version.
ALTER TABLE inventory_observation_receipt
    DROP CONSTRAINT inventory_observation_receipt_observation_kind_check,
    ADD CONSTRAINT inventory_observation_receipt_observation_kind_check
        CHECK (observation_kind IN ('HEADER','COUNT','WASTE','STOCK_ORDER'));
