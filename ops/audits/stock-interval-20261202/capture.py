#!/usr/bin/env python3
"""Bounded aggregate SELECT capture. No payload export, source request or data repair."""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SPEC = importlib.util.spec_from_file_location('historical_audit', ROOT / 'ops/audits/historical-coverage/audit.py')
AUDIT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(AUDIT)

# Candidate dates are observed canonical metadata, not an approved inventory cutoff.
QUERIES = {
    'session': "select now() captured_at,current_setting('transaction_read_only') read_only,current_setting('default_transaction_read_only') default_read_only,current_setting('transaction_isolation') isolation",
    'boundaries': """select s.stocktake_id,s.stocktake_date,s.total_stock_value::text,
        s.is_partial,s.is_locked,r.payload_sha256 header_sha256
        from canonical_stocktake s join raw_record r on r.id=s.raw_record_id
        where s.source_system='CTB' and s.superseded_at is null
          and s.stocktake_id in(41,45) order by stocktake_date,stocktake_id""",
    'invoice_headers': """select case when invoice_date='2026-11-04' then 'opening_date'
        when invoice_date='2026-11-24' then 'closing_date' else 'strict_interior' end date_bucket,
        count(*) headers,count(distinct invoice_date) observed_dates,
        count(*) filter(where total_amount is null) unknown_amount,
        count(*) filter(where total_amount<0) negative_headers,
        count(*) filter(where supplier_logical_id is null) unlinked_supplier,
        sum(total_amount)::text recorded_header_amount
        from canonical_invoice where source_system='CTB' and superseded_at is null
          and invoice_date between '2026-11-04' and '2026-11-24'
        group by 1 order by 1""",
    'invoice_lines': """select case when invoice_date='2026-11-04' then 'opening_date'
        when invoice_date='2026-11-24' then 'closing_date' else 'strict_interior' end date_bucket,
        count(*) lines,count(distinct invoice_date) observed_dates,
        count(*) filter(where invoice_logical_id is null) unparented_lines,
        sum(line_total)::text recorded_line_amount
        from canonical_invoice_line where source_system='CTB' and superseded_at is null
          and invoice_date between '2026-11-04' and '2026-11-24'
        group by 1 order by 1""",
    'waste': """select case when wastage_date='2026-11-04' then 'opening_date'
        when wastage_date='2026-11-24' then 'closing_date' else 'strict_interior' end date_bucket,
        count(*) lines,count(distinct wastage_date) observed_dates,
        count(*) filter(where cost is null) unknown_cost,
        sum(cost)::text recorded_source_cost
        from canonical_wastage where source_system='CTB' and superseded_at is null
          and wastage_date between '2026-11-04' and '2026-11-24'
        group by 1 order by 1""",
}


def capture():
    return {'queries': QUERIES, 'results': AUDIT.read(
        'goldys-prod-postgres-1', '\n'.join(AUDIT.section(k, v) for k, v in QUERIES.items()))}


if __name__ == '__main__':
    print(json.dumps(capture(), indent=2))
