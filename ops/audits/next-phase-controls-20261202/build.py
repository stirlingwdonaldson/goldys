#!/usr/bin/env python3
"""Join committed aggregate controls offline; never fetch, parse private bytes or apply."""
import argparse
import calendar
import hashlib
import importlib.util
import json
from datetime import date
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
PLAN = 'docs/plans/incomplete-data-2026-12-02/'
MANIFEST = 'backend/src/main/resources/lightspeed-history-20261126.json'
BASELINE = 'ops/audits/lightspeed-rehearsal-20261202/baseline-summary.json'
REHEARSAL = 'ops/audits/lightspeed-rehearsal-20261202/receipt-rehearsal-summary.json'
CTB = 'ops/audits/ctb-retained-20261202/evidence.json'
FILES = (
    MANIFEST, BASELINE, REHEARSAL, CTB,
    PLAN + 'coverage-baseline.json', PLAN + 'source-feasibility-evidence.json',
    'ops/audits/lifetime-coverage/inventory.py',
    'ops/audits/lifetime-coverage/evidence-lock.json',
    'docs/operations/lightspeed-history-recovery.md',
    'ops/recovery/lightspeed-history-20261126/README.md',
    *(PLAN + name for name in ('aggregate-snapshot.json', 'focused-snapshot.json',
                              'stock-raw-comparison.json', 'evidence-queries.sql', 'README.md')),
)
MISSING_CONTROLS = (
    'dated_account_company_site_association_or_explicit_96181_qualification_acceptance',
    'dataset_first_use_and_end_of_use',
    'independent_window_identity_population_and_signed_quantity_control',
    'independent_comparable_window_net_tax_gross_and_adjustment_control',
    'contemporary_closure_or_verified_empty_evidence_for_absent_dates',
)


def sha(body):
    return hashlib.sha256(body).hexdigest()


def digest(value):
    return sha(json.dumps(value, sort_keys=True, separators=(',', ':')).encode())


def input_hashes(root):
    return {name: sha((root / name).read_bytes()) for name in FILES}


def section(data, name):
    rows = [entry['data'] for entry in data['results'] if entry['section'] == name]
    if len(rows) != 1:
        raise ValueError('Expected one evidence section: ' + name)
    return rows[0]


def build(root, expected):
    hashes = input_hashes(root)
    if hashes != expected:
        raise ValueError('Input bytes changed; prior dossier invalid. Review and repin explicitly.')
    read = lambda name: json.loads((root / name).read_text())
    inventory_path = root / 'ops/audits/lifetime-coverage/inventory.py'
    spec = importlib.util.spec_from_file_location('retained_inventory', inventory_path)
    inventory = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(inventory)
    coverage = read(PLAN + 'coverage-baseline.json')
    rebuilt = inventory.build(root, coverage['coverage_cutoff'], coverage['assessment_date'],
                              read('ops/audits/lifetime-coverage/evidence-lock.json'))
    if rebuilt != coverage:
        raise ValueError('Retained coverage baseline differs from its reproducible inventory')
    manifest, baseline, rehearsal = [read(name) for name in (MANIFEST, BASELINE, REHEARSAL)]
    if baseline['manifest_sha256'] != hashes[MANIFEST] or rehearsal['manifest_sha256'] != hashes[MANIFEST]:
        raise ValueError('Rehearsal is not bound to selected manifest')
    originals = {entry['file']: entry for entry in baseline['files']}
    if len(originals) != len(manifest['files']):
        raise ValueError('File membership differs')
    monthly = next(entry['retained_months'] for entry in coverage['inventory']
                   if entry['source'] == 'LIGHTSPEED' and entry['dataset'] == 'canonical_sale_item')
    absences = coverage['headline_absences']['retained_dates']
    files = []
    for entry in manifest['files']:
        original = originals[entry['file']]
        if any(original[key] != entry[key] for key in ('sha256', 'rows', 'quantity', 'amount', 'tax')):
            raise ValueError('Manifest and retained original aggregate controls differ')
        first, last = date.fromisoformat(entry['first']), date.fromisoformat(entry['last'])
        is_month = first != last
        if is_month and (first.day != 1 or first.year != 2025 or first.month != last.month
                         or last.day != calendar.monthrange(last.year, last.month)[1]):
            raise ValueError('Unexpected selected monthly window')
        observed = [row for row in monthly if row['period'] == first.isoformat()[:7]] if is_month else []
        if is_month and len(observed) != 1:
            raise ValueError('Missing canonical monthly observation')
        if Decimal(entry['amount']) - Decimal(entry['tax']) != Decimal(entry['ex_tax']):
            raise ValueError('Same-input financial arithmetic differs')
        files.append({
            'file': entry['file'], 'sha256': entry['sha256'], 'bytes': original['bytes'],
            'window': [entry['first'], entry['last']], 'site': entry['sites'],
            'date_basis': 'Australia/Melbourne source sale-closed calendar date; no inferred timestamp or trading-day reattribution',
            'source_observation': entry,
            'canonical_month_observation': observed[0] if observed else None,
            'selected_day_canonical_population': None,
            'headline_absences_in_window': [day for day in absences if entry['first'] <= day <= entry['last']],
            'source_absent_dates': (['2025-01-28'] if first.month == 1 and is_month else
                                    ['2025-12-25'] if first.month == 12 and is_month else []),
            'source_absence_basis': 'Reviewed historical recovery runbook; not closure evidence',
            'external_expected_population': None, 'independent_window_controls': [],
            'same_input_controls': ['manifest rows, signed quantity, gross, tax and derived net',
                                    'retained-original checksum/control aggregate',
                                    'parser/canonical/projection rehearsal parity'],
            'financial_correction_candidates_dated_manifest': sum(
                entry['first'] <= correction['closed_date'] <= entry['last']
                for correction in manifest['corrections']),
            'first_use': None, 'end_of_use': None,
            'state': 'held_independent_controls_missing',
            'population_state': 'known_incomplete_2025_snapshot' if is_month else 'selected_day_population_unavailable_in_monthly_aggregate',
            'missing_evidence': list(MISSING_CONTROLS),
        })
    source = read(PLAN + 'source-feasibility-evidence.json')
    aggregate = read(PLAN + 'aggregate-snapshot.json')
    ctb = read(CTB)
    result = {
        'version': 1, 'tool_sha256': sha(Path(__file__).read_bytes()), 'input_hashes': hashes,
        'assessment_date': coverage['assessment_date'], 'coverage_cutoff': coverage['coverage_cutoff'],
        'currency': 'dated_committed_snapshots_only', 'production_apply_eligible': False,
        'historical_inventory_validation': {'reproduces_exactly': True},
        'lifetime': {'first_use': None, 'end_of_use': None,
                     'inventory_entries': len(coverage['inventory']),
                     'monthly_observations': sum(len(e.get('retained_months', [])) for e in coverage['inventory']),
                     'headline_absences': coverage['headline_absences']},
        'current_feed': {'cutoff': coverage['coverage_cutoff'],
                         'assessment_day': coverage['assessment_date'],
                         'state': 'pending_completed_day_and_fresh_receipt_acceptance',
                         'historical_hold_is_separate': True},
        'files': files,
        'dated_rehearsal': {'snapshot': baseline['snapshot'],
                            'baseline_sha256': baseline['baseline_sha256'],
                            'history_sha256': baseline['history_sha256'],
                            'source_rows': baseline['source_rows'],
                            'missing_identities': baseline['missing_identities'],
                            'receipt_summary': rehearsal},
        'retained_opentable': {
            'later_raw_capture': [row for row in section(source, 'retained') if row['source_system'] == 'OPENTABLE'],
            'earlier_snapshot': aggregate['snapshot'],
            'earlier_runs': [row for row in aggregate['latest_runs'] if row['source_system'] == 'OPENTABLE'],
            'earlier_processing_stages': [row for row in aggregate['latest_processing_stages'] if row['source_system'] == 'OPENTABLE'],
            'earlier_observations': [entry for entry in coverage['inventory'] if entry['source'] == 'OPENTABLE'],
            'later_run_to_canonical_parity': None, 'source_population': None,
        },
        'retained_recipe': {'snapshot': section(ctb, 'session'),
                            'group_parity': section(ctb, 'recipe_group_parity'),
                            'capture_scope': section(source, 'recipe_capture_scope'),
                            'capture_dates': [row for row in section(source, 'retained')
                                              if row['fetcher_identity'] in ('ctb-recipe-definition', 'ctb-recipe-direct-stocks', 'ctb-recipe-usages')],
                            'external_population': None, 'replay_justified': False},
    }
    result['assessment_digest'] = digest(result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Compare without writing')
    args = parser.parse_args()
    result = build(ROOT, json.loads((HERE / 'input-lock.json').read_text()))
    body = json.dumps(result, indent=2, sort_keys=True) + '\n'
    target = HERE / 'dossier.json'
    if args.check:
        if target.read_text() != body:
            raise SystemExit('Generated dossier differs')
        print('Dossier reproduces exactly; all scoped files remain held.')
    else:
        target.write_text(body)


if __name__ == '__main__':
    main()
