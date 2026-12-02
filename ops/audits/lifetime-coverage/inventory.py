#!/usr/bin/env python3
"""Offline inventory of dated aggregate evidence; never a completeness certificate."""
import argparse
import hashlib
import json
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path

VERSION = 1
ROOT = Path(__file__).resolve().parents[3]
EVIDENCE = Path('docs/plans/incomplete-data-2026-12-02')
FILES = ('aggregate-snapshot.json', 'focused-snapshot.json', 'stock-raw-comparison.json',
         'evidence-queries.sql', 'README.md')


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def iso_date(value):
    result = date.fromisoformat(value)
    if result.isoformat() != value:
        raise ValueError('Expected ISO calendar date')
    return result


def count(value):
    if type(value) is not int or value < 0:
        raise ValueError('Expected nonnegative integer observation')


def validate_snapshot(data):
    if not isinstance(data, dict) or len(data.get('snapshot', [])) != 1:
        raise ValueError('Missing snapshot metadata')
    meta = data['snapshot'][0]
    if meta.get('read_only') != 'on' or meta.get('default_read_only') != 'on':
        raise ValueError('Snapshot must attest both read-only flags')
    captured = datetime.fromisoformat(meta['captured_at'])
    if captured.utcoffset() is None:
        raise ValueError('Snapshot capture must include timezone')
    for key, rows in data.items():
        if not isinstance(rows, list):
            raise ValueError('Expected snapshot section arrays')
        if key == 'limitations':
            continue
        for row in rows:
            if not isinstance(row, dict):
                raise ValueError('Expected observation object')
            for field, value in row.items():
                if field in ('rows', 'observed_days', 'deliveries', 'distinct_payloads', 'bytes'):
                    count(value)
                if field in ('first_date', 'last_date', 'missing_date'):
                    iso_date(value)
            if 'first_date' in row and row['first_date'] > row['last_date']:
                raise ValueError('Reversed observation dates')
            if key.endswith('_monthly'):
                iso_date(row['period'] + '-01')
    return captured.date()



def validate_focused(data):
    counters = {
        'headline_quality': ('dates', 'null_net', 'conflicts'),
        'lightspeed_2025': ('lines',), 'retained_2025': ('bytes', 'copies'),
        'ctb_costs': ('facts', 'missing_cost_fields', 'zero_unit_nonzero_qty'),
        'classification': ('dates', 'fully_classified_known_net'),
        'labour': ('facts', 'missing_endpoints', 'unknown_actual_cost', 'zero_actual_cost'),
        'invoice_links': ('headers', 'missing_supplier'),
        'invoice_lines': ('lines', 'missing_amount', 'missing_invoice'),
        'invoice_flags': ('flags',), 'stock_headers': ('stocktake_id',),
        'stock_lines': ('stocktake_id', 'lines'),
    }
    dates = {'headline_quality': ('min', 'max'), 'labour': ('min', 'max'),
             'invoice_links': ('first_2026',), 'stock_headers': ('stocktake_date',),
             'headline_gaps': ('missing_date',), 'ctb_detail_gaps': ('missing_date',)}
    decimals = {'lightspeed_2025': ('gross', 'quantity'),
                'stock_headers': ('total_stock_value',), 'stock_lines': ('value',)}
    for section in counters.keys() | dates.keys():
        if not data.get(section):
            raise ValueError('Missing bounded evidence section: ' + section)
        for row in data[section]:
            for field in counters.get(section, ()):
                if field not in row:
                    raise ValueError('Missing counter: ' + section + '.' + field)
                count(row[field])
            for field in dates.get(section, ()):
                iso_date(row.get(field))
            for field in decimals.get(section, ()):
                value = row.get(field)
                if not isinstance(value, str):
                    raise ValueError('Expected decimal string: ' + section + '.' + field)
                try:
                    if not Decimal(value).is_finite():
                        raise ValueError('Nonfinite decimal observation')
                except InvalidOperation as error:
                    raise ValueError('Invalid decimal observation') from error
    measures = [row.get('measure') for row in data['labour']]
    if sorted(measures) != ['ROSTER', 'WORKED']:
        raise ValueError('Expected distinct WORKED and ROSTER observations')
    for row in data['invoice_flags']:
        if not isinstance(row.get('flag_type'), str) or not row['flag_type']:
            raise ValueError('Missing invoice flag type')
    for row in data['stock_headers']:
        if any(type(row.get(field)) is not bool for field in ('is_locked', 'is_partial')):
            raise ValueError('Expected stock header boolean flags')


def validate_dataset_membership(aggregate):
    for dataset, rows in aggregate.items():
        if not dataset.startswith(('canonical_', 'resolved_', 'source_product')):
            continue
        for row in rows:
            if not isinstance(row.get('source'), str) or not row['source']:
                raise ValueError('Missing dataset source')
            if 'rows' not in row:
                raise ValueError('Missing dataset row count')
            count(row['rows'])
        if dataset.endswith('_monthly'):
            parents = aggregate.get(dataset.removesuffix('_monthly'), [])
            for row in rows:
                if sum(parent['source'] == row['source'] for parent in parents) != 1:
                    raise ValueError('Monthly observation needs exactly one source parent')
                if 'observed_days' not in row:
                    raise ValueError('Missing monthly observed-day count')
                count(row['observed_days'])
        elif len({row['source'] for row in rows}) != len(rows):
            raise ValueError('Duplicate dataset/source parent')

def build(root, cutoff, as_of, expected, reassess=False):
    cutoff, as_of = iso_date(cutoff), iso_date(as_of)
    if cutoff > as_of:
        raise ValueError('Coverage cutoff cannot be after assessment date')
    blobs = {name: (root / EVIDENCE / name).read_bytes() for name in FILES}
    hashes = {name: hashlib.sha256(body).hexdigest() for name, body in blobs.items()}
    changed = hashes != expected
    if changed and not reassess:
        raise ValueError('Evidence changed: explicit --reassess required; prior assessment invalid')
    aggregate, focused = [json.loads(blobs[name]) for name in FILES[:2]]
    capture_days = [validate_snapshot(data) for data in (aggregate, focused)]
    validate_focused(focused)
    validate_dataset_membership(aggregate)
    if as_of < max(capture_days):
        raise ValueError('Assessment date precedes retained evidence capture')
    if cutoff > min(capture_days):
        raise ValueError('Cutoff exceeds retained snapshot capture date')
    stock = json.loads(blobs['stock-raw-comparison.json'])
    if not isinstance(stock, list) or len(stock) != 1 or stock[0]['section'] != 'stock_raw_comparison':
        raise ValueError('Invalid stock comparison')
    required = ('headline_gaps', 'headline_quality', 'lightspeed_2025', 'ctb_detail_gaps',
                'ctb_costs', 'classification', 'labour', 'invoice_links', 'invoice_lines',
                'invoice_flags', 'stock_headers', 'stock_lines')
    if any(not focused.get(key) for key in required):
        raise ValueError('Missing bounded evidence section; review required')
    if not stock[0]['data']:
        raise ValueError('Missing stock membership evidence')
    for row in stock[0]['data']:
        for field in ('pages', 'unique_ids', 'occurrences', 'unique_rows',
                      'min_advertised', 'max_advertised', 'absent_current_lines'):
            count(row[field])
        if not row['manifest'] or len(row['manifest']) != row['pages']:
            raise ValueError('Missing stock page manifest')
        if len({page['raw_id'] for page in row['manifest']}) != row['pages']:
            raise ValueError('Duplicate stock page identity')
        for page in row['manifest']:
            if len(page['sha256']) != 64 or any(c not in '0123456789abcdef' for c in page['sha256']):
                raise ValueError('Invalid stock page hash')
    entries = []
    for dataset, rows in sorted(aggregate.items()):
        if not dataset.startswith(('canonical_', 'resolved_', 'source_product')) or dataset.endswith('_monthly'):
            continue
        for row in rows:
            monthly = [m for m in aggregate.get(dataset + '_monthly', []) if m['source'] == row['source']]
            if len({m['period'] for m in monthly}) != len(monthly):
                raise ValueError('Duplicate source/month observation')
            if monthly and sum(m['rows'] for m in monthly) != row['rows']:
                raise ValueError('Monthly population does not reconcile: ' + dataset)
            entries.append({'source': row['source'], 'dataset': dataset, 'venue': None,
                            'first_use': None, 'end_of_use': None,
                            'population_control': None, 'completeness': 'unverified',
                            'observed': row, 'retained_months': monthly,
                            'extends_after_cutoff': row.get('last_date', '') > cutoff.isoformat(),
                            'date_basis': 'source/business dates; not capture timestamps'})
    raw = aggregate['raw_sources']
    for source in ('MARKETMAN', 'DEPUTY'):
        if any(r['source_system'] == source for r in raw):
            raise ValueError('Zero-retained-source assertion changed; reassessment needs reviewed rules')
        entries.append({'source': source, 'dataset': 'raw_ledger', 'venue': None,
                        'retained_deliveries': 0, 'source_population': None, 'first_use': None,
                        'end_of_use': None, 'completeness': 'unverified'})
    gaps = [r['missing_date'] for r in focused['headline_gaps']]
    if gaps != sorted(set(gaps)):
        raise ValueError('Headline absence dates must be unique and ordered')
    # Keep all retained dates; a narrower cutoff is a view, never evidence deletion.
    holds = {key: focused[key] for key in (
        'lightspeed_2025', 'ctb_detail_gaps', 'ctb_costs', 'classification', 'labour',
        'invoice_links', 'invoice_lines', 'invoice_flags', 'stock_headers', 'stock_lines')}
    result = {'format_version': VERSION, 'rule_version': VERSION,
              'rule_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
              'evidence_hashes': hashes,
              'coverage_cutoff': cutoff.isoformat(), 'assessment_date': as_of.isoformat(),
              'evidence_state': 'changed_reassessment_unreviewed' if changed else 'pinned',
              'currency': 'dated_snapshot' if as_of == max(capture_days) else 'stale_snapshot',
              'snapshot_metadata': {'aggregate': aggregate['snapshot'], 'focused': focused['snapshot']},
              'inventory': entries, 'raw_capture_inventory': raw,
              'headline_absences': {'retained_dates': gaps,
                  'through_cutoff': [d for d in gaps if d <= cutoff.isoformat()],
                  'scope': focused['headline_quality'], 'closure_population_known': False},
              'historical_exception_scope': 'Dated retained evidence; changed reassessment is unreviewed',
              'scoped_assessments': [] if changed else [
                  {'source': 'LIGHTSPEED', 'dataset': 'canonical_sale_item',
                   'window': ['2025-01-01', '2025-12-31'], 'dimension': 'financial_population',
                   'state': 'known_incomplete', 'evidence': 'focused:lightspeed_2025; plan:W1'},
                  {'source': 'CTB', 'dataset': 'source_product_sale_fact',
                   'dates': [r['missing_date'] for r in focused['ctb_detail_gaps']],
                   'dimension': 'detail_population', 'state': 'known_incomplete',
                   'evidence': 'focused:ctb_detail_gaps'},
                  {'source': 'CTB', 'dataset': 'canonical_stock_count',
                   'identities': [r['source_record_ref'] for r in stock[0]['data']],
                   'dimension': 'membership', 'state': 'known_incomplete',
                   'evidence': 'stock_raw_comparison'},
                  {'source': 'CTB', 'dataset': 'canonical_invoice_line',
                   'dimension': 'invoice_identity', 'state': 'known_incomplete',
                   'evidence': 'focused:invoice_lines'},
                  {'source': 'CTB', 'dataset': 'source_product_sale_fact',
                   'dimension': 'supported_cost_and_classification', 'state': 'known_incomplete',
                   'evidence': 'focused:ctb_costs,classification'},
                  {'source': 'TANDA', 'dataset': 'canonical_labour_entry', 'measure': 'WORKED',
                   'dimension': 'endpoints_and_actual_cost', 'state': 'known_incomplete',
                   'evidence': 'focused:labour'}],
              'known_exception_evidence': holds, 'stock_membership_evidence': stock[0]['data'],
              'limitations': aggregate['limitations'] + [
                  'First use, venue qualification and independent source populations remain unknown.',
                  'Future reservations/rosters do not establish historical coverage or feed freshness.',
                  'ROSTER actual cost is inapplicable; WORKED zero and unknown costs are distinct.',
                  'Dated exception evidence is historical; changed reassessments require review.',
                  'Snapshot exception counters do not prove present operational status.',
                  'Evidence inventory only: no runtime semantic assessment or verified complete state.']}
    result['assessment_digest'] = digest(result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cutoff', required=True, help='Explicit inclusive business-date cutoff')
    parser.add_argument('--as-of', required=True, help='Explicit date against which to label snapshot age')
    parser.add_argument('--reassess', action='store_true', help='Emit unreviewed changed-evidence inventory')
    args = parser.parse_args()
    try:
        lock = json.loads(Path(__file__).with_name('evidence-lock.json').read_text())
        result = build(ROOT, args.cutoff, args.as_of, lock, args.reassess)
    except (ValueError, KeyError, TypeError, OSError) as error:
        parser.error(str(error))
    print(json.dumps(result, indent=2, sort_keys=True))


if __name__ == '__main__':
    main()
