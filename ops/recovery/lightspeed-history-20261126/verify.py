"""Independent verification of the isolated recovery, never a production writer."""
import csv
import hashlib
import io
import json
import subprocess
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

ROOT = Path('/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads')
OUT = Path('/tmp/goldys-history-rehearsal-20261126')
COMPARISON = Path('/tmp/goldys-history-comparison-20261126')

def query(sql):
    return subprocess.check_output([
        'docker', 'exec', '-e', 'PGOPTIONS=-c default_transaction_read_only=on',
        'goldys-history-rehearsal-20261126', 'psql', '-X', '-qAt',
        '-U', 'rehearsal', '-d', 'history_rehearsal', '-v', 'ON_ERROR_STOP=1', '-c', sql
    ], text=True)

def rows(sql):
    return csv.DictReader(io.StringIO(query('COPY (' + sql + ') TO STDOUT CSV HEADER')))

def aggregate():
    return [Decimal(0), Decimal(0), Decimal(0)]

source = {}
expected_hash = {}
manifest = json.loads((COMPARISON / 'summary.json').read_text())
for entry in manifest['source_files']:
    path = ROOT / entry['file']
    assert hashlib.sha256(path.read_bytes()).hexdigest() == entry['sha256']
    with path.open(newline='') as handle:
        for row in csv.DictReader(handle):
            key = row['Sales Data Receipt Line ID']
            assert key not in source, 'Duplicate source identity'
            source[key] = row
            expected_hash[key] = entry['sha256']
assert len(source) == 411260
current = list(rows("SELECT source_record_ref,trading_date,item_name,quantity_sold,amount,total_tax,raw_record_id FROM canonical_sale_item WHERE superseded_at IS NULL"))
assert len(current) == len(source)
actual_ids = set()
baseline_ids = {json.loads(line)['source_record_ref'] for line in (OUT / 'baseline.ndjson').open()}
raw_hashes = {row['id']: row['hash'] for row in rows("SELECT id,encode(sha256(payload_bytes),'hex') hash FROM raw_record WHERE fetcher_identity='lightspeed-sale-items'")}
new_provenance_verified = 0
financial_diffs = []
name_diffs = []
products = defaultdict(aggregate)
parma = defaultdict(lambda: {'quantity': Decimal(0), 'days': set()})
for row in current:
    key = row['source_record_ref']
    assert key not in actual_ids
    actual_ids.add(key)
    expected = source[key]
    if key not in baseline_ids or row['raw_record_id'] in raw_hashes:
        assert raw_hashes[row['raw_record_id']] == expected_hash[key]
        new_provenance_verified += 1
    assert row['trading_date'] == expected['Sales Data Sale Closed Date']
    values = [Decimal(row[k]) for k in ['quantity_sold', 'amount', 'total_tax']]
    fresh = [Decimal(expected[k]) for k in ['Sales Data Product Quantity', 'Sales Data Total Inc Tax', 'Sales Data Total Tax']]
    if values != fresh:
        financial_diffs.append(key)
    if row['item_name'] != expected['Products Product Name']:
        name_diffs.append(key)
    if row['trading_date'].startswith('2025'):
        for i, value in enumerate(values):
            products[row['item_name']][i] += value
        if 'parma' in row['item_name'].lower():
            parma[row['item_name']]['quantity'] += values[0]
            parma[row['item_name']]['days'].add(row['trading_date'])
assert actual_ids == set(source)
assert not financial_diffs, f'{len(financial_diffs)} remaining financial differences'
control_diffs = []
with (ROOT / 'Sales By Product (1).csv').open(newline='') as handle:
    for row in csv.DictReader(handle):
        name = row['Products Product Name Bo']
        if name in ('', 'Total', 'Totals'):
            continue
        expected = [Decimal(row[k]) for k in ['Sales Data Product Quantity', 'Sales Data Total Inc Tax', 'Sales Data Total Tax']]
        actual = products.pop(name, aggregate())
        if actual != expected:
            control_diffs.append({'name': name, 'actual': actual, 'control': expected})
for name, actual in products.items():
    control_diffs.append({'name': name, 'actual': actual, 'control': None})
annual = list(rows("SELECT sum(quantity_sold) quantity,sum(amount) amount,sum(total_tax) tax FROM canonical_sale_item WHERE superseded_at IS NULL AND trading_date BETWEEN '2025-01-01' AND '2025-12-31'"))[0]
assert [Decimal(annual[k]) for k in ('quantity', 'amount', 'tax')] == [Decimal('454317'), Decimal('6440790.38'), Decimal('583412.68')]
projection = list(rows("SELECT sum(quantity) quantity,sum(amount) amount FROM resolved_sale_item_day WHERE trading_date BETWEEN '2025-01-01' AND '2025-12-31'"))[0]
assert all(Decimal(projection[k]) == Decimal(annual[k]) for k in ('quantity', 'amount'))
# resolved_sale_line is the application's merchandise-history view, not a second ad hoc import.
resolved = list(rows("SELECT item_name,sum(quantity_sold) quantity,count(distinct trading_date) days FROM resolved_sale_line WHERE source_system='LIGHTSPEED' AND trading_date BETWEEN '2025-01-01' AND '2025-12-31' AND lower(item_name) LIKE '%parma%' GROUP BY item_name ORDER BY item_name"))
for row in resolved:
    assert Decimal(row['quantity']) == parma[row['item_name']]['quantity']
    assert int(row['days']) == len(parma[row['item_name']]['days'])
assert len(resolved) == len(parma)
result = {
    'current_ids': len(current), 'recovery_and_correction_provenance_verified': new_provenance_verified, 'financial_differences': financial_diffs,
    'retained_name_difference_ids': name_diffs, 'product_name_control_differences': control_diffs,
    'annual_totals': annual, 'daily_projection_totals': projection,
    'resolved_parma': resolved,
    'limitations': ['Isolated rehearsal only; no production import.',
                    'Date is observed sale-closed date, not verified 02:00 trading date.',
                    'Existing names preserved; name-based product controls may differ.',
                    'Source company/site-name association remains independently unconfirmed.']
}
(OUT / 'verification.json').write_text(json.dumps(result, indent=2, default=str))
print(json.dumps(result, indent=2, default=str))
