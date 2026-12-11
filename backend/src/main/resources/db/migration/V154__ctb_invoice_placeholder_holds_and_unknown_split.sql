WITH held AS (
    SELECT id, logical_entity_id, invoice_number, invoice_date, supplier_name, pdf_filename
    FROM canonical_invoice
    WHERE source_system = 'CTB'
      AND superseded_at IS NULL
      AND valid_to IS NULL
      AND (invoice_date < DATE '2020-01-01'
           OR invoice_date > (now() AT TIME ZONE 'Australia/Melbourne')::date + 60)
),
flagged AS (
    INSERT INTO invoice_ingest_flag (id, flag_type, invoice_number, pdf_filename, stock_code, detail, occurred_at)
    SELECT gen_random_uuid(), 'INVOICE_HELD_FOR_REVIEW', h.invoice_number, h.pdf_filename, NULL,
           coalesce(h.supplier_name, 'Unknown supplier') || ': invoice date ' || h.invoice_date
               || CASE WHEN h.invoice_date < DATE '2020-01-01'
                       THEN ' is before 2020-01-01 (placeholder)'
                       ELSE ' is more than 60 days ahead' END,
           now()
    FROM held h
    RETURNING id
),
held_lines AS (
    UPDATE canonical_invoice_line l
    SET superseded_at = now()
    FROM held h
    WHERE l.source_system = 'CTB'
      AND l.superseded_at IS NULL
      AND (l.invoice_logical_id = h.logical_entity_id
           OR (l.invoice_logical_id IS NULL
               AND l.invoice_number = h.invoice_number
               AND l.invoice_date = h.invoice_date))
    RETURNING l.id
)
UPDATE canonical_invoice i
SET superseded_at = now()
FROM held h
WHERE i.id = h.id;

WITH guard AS (
    SELECT s.logical_entity_id AS supplier_id, s.source_record_ref AS supplier_ref
    FROM canonical_supplier s
    WHERE s.source_system = 'CTB'
      AND s.source_record_ref = 'name:dog street'
      AND s.superseded_at IS NULL
      AND EXISTS (SELECT 1 FROM canonical_invoice
                  WHERE id = '494671dd-5de4-4529-bcff-445bd124f4ca' AND superseded_at IS NULL)
      AND EXISTS (SELECT 1 FROM canonical_invoice_line
                  WHERE id = '952ef043-1417-49f4-a2fc-dcab3861602c' AND superseded_at IS NULL)
      AND NOT EXISTS (SELECT 1 FROM canonical_invoice
                      WHERE source_system = 'CTB'
                        AND source_record_ref = 'name:dog street::Unknown'
                        AND superseded_at IS NULL)
),
retired AS (
    UPDATE canonical_invoice_line
    SET superseded_at = now()
    WHERE id = '952ef043-1417-49f4-a2fc-dcab3861602c'
      AND EXISTS (SELECT 1 FROM guard)
    RETURNING id
),
header AS (
    INSERT INTO canonical_invoice (
        id, logical_entity_id, source_system, source_record_ref, raw_record_id, supplier_name,
        invoice_number, invoice_date, due_date, total_amount, valid_from, valid_to, recorded_at,
        superseded_at, purchase_number, account_number, tax_code, amount_ex_tax, gst_amount,
        freight_amount, freight_gst_amount, pdf_filename, supplier_logical_id, supplier_source_ref)
    SELECT gen_random_uuid(), 'e6f48cb7-6611-37d4-9538-998f4388e309', d.source_system,
           'name:dog street::Unknown', d.raw_record_id, d.supplier_name, d.invoice_number,
           d.invoice_date, d.due_date, d.total_amount, d.valid_from, NULL, now(), NULL,
           d.purchase_number, d.account_number, d.tax_code, d.amount_ex_tax, d.gst_amount,
           d.freight_amount, d.freight_gst_amount, d.pdf_filename, g.supplier_id, g.supplier_ref
    FROM canonical_invoice d CROSS JOIN guard g
    WHERE d.id = 'c0ff9f18-7b55-45a9-9afe-8d742b3e3071'
    RETURNING id
)
INSERT INTO canonical_invoice_line (
    id, logical_entity_id, source_system, source_record_ref, raw_record_id, invoice_number,
    invoice_date, product_name_key, quantity, unit_cost, line_total, category, valid_from,
    valid_to, recorded_at, superseded_at, stock_code, uom, unit_quantity, pack_size, wet_amount,
    origin, line_total_inc_tax, line_gst_amount, line_tax_rate, inc_gst, invoice_logical_id)
SELECT gen_random_uuid(), v.logical_id::uuid, l.source_system, v.ref, l.raw_record_id,
       l.invoice_number, l.invoice_date, l.product_name_key, l.quantity, l.unit_cost, l.line_total,
       l.category, l.valid_from, NULL, now(), NULL, l.stock_code, l.uom, l.unit_quantity,
       l.pack_size, l.wet_amount, 'CSV', l.line_total_inc_tax, l.line_gst_amount,
       l.line_tax_rate, l.inc_gst, 'e6f48cb7-6611-37d4-9538-998f4388e309'
FROM (VALUES
    ('bdc1a514-d484-4da2-b3e3-80fbb42850c0'::uuid,
     'name:dog street::Unknown:cd5323d7c5e521a2b503727689fd4272822674b3e05e68c0ddea91bab15c4549',
     'fe050e5f-78f8-3f3e-a2c2-371bfc05fdd8'),
    ('952ef043-1417-49f4-a2fc-dcab3861602c'::uuid,
     'name:dog street::Unknown:40e9a9ee79ba199feb412b844389fcd71b89c7ebe27a26728822cdd83868b62f',
     'd8829237-236c-3aef-9b1c-02efd03169f0')
) AS v(source_id, ref, logical_id)
JOIN canonical_invoice_line l ON l.id = v.source_id
WHERE EXISTS (SELECT 1 FROM guard);

INSERT INTO invoice_ingest_flag (id, flag_type, invoice_number, pdf_filename, stock_code, detail, occurred_at)
SELECT gen_random_uuid(), 'INVOICE_HELD_FOR_REVIEW', i.invoice_number, i.pdf_filename, NULL,
       coalesce(i.supplier_name, 'Unknown supplier') || ': invoice number ''' || i.invoice_number
           || ''' is a placeholder; the invoice is still published but its identity needs review',
       now()
FROM canonical_invoice i
WHERE i.source_system = 'CTB'
  AND i.superseded_at IS NULL
  AND i.valid_to IS NULL
  AND (lower(btrim(i.invoice_number)) IN ('unknown', 'n/a', 'na', 'none', 'null', 'tba', 'tbc', '')
       OR i.invoice_number !~ '[[:alnum:]]')
  AND NOT EXISTS (SELECT 1 FROM invoice_ingest_flag f
                  WHERE f.flag_type = 'INVOICE_HELD_FOR_REVIEW'
                    AND f.invoice_number = i.invoice_number
                    AND f.detail = coalesce(i.supplier_name, 'Unknown supplier') || ': invoice number '''
                        || i.invoice_number
                        || ''' is a placeholder; the invoice is still published but its identity needs review');
