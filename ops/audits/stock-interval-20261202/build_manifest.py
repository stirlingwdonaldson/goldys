#!/usr/bin/env python3
"""Build a non-financial candidate control manifest from captured aggregates only."""
import hashlib
import json
from datetime import date
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
INPUTS = (
    HERE / 'aggregate-evidence.json',
    ROOT / 'docs/plans/incomplete-data-2026-12-02/stock-raw-comparison.json',
    ROOT / 'docs/plans/incomplete-data-2026-12-02/source-feasibility-evidence.json',
    ROOT / 'ops/audits/ctb-retained-20261202/evidence.json',
)
HOLDS = {
    'membership': 'Absence-as-replacement, physical scope, atomic snapshot and empty semantics unproven; 43/27 obsolete candidate rows remain.',
    'source_residual': '41 detail exceeds header by 125.50; 45 has a small unapproved rounding residual. No adjustment or tolerance applied.',
    'cutoff': 'Only business dates known; opening/closing instants and boundary-day receipt/waste inclusion unknown.',
    'receipts': 'Invoice dates/amounts do not establish delivered stock quantities, receiving date, inventory inclusion or complete receipt population.',
    'transfers': 'Inbound/outbound, location scope and matched transfer population unavailable.',
    'credits': 'No validated return/credit movement population; zero negative invoice headers does not prove no credits.',
    'conversions': 'Stock identity, pack/UOM conversion and effective versions not validated across boundaries and movements.',
    'valuation': 'Approved valuation basis, source unit-cost meaning, currency and recoverable tax unknown.',
    'waste': 'Recorded waste is a separate observation; complete waste/other-use population and accounting treatment unvalidated.',
    'invoice_reconciliation': 'Header and line populations/amounts are separate controls; differences are unexplained, not net movements.',
    'population': 'Retained observations do not certify external completeness, same physical inventory scope or true first use.',
}


def sections(evidence):
    result = {x['section']: x['data'] for x in evidence['results']}
    if len(result) != len(evidence['results']):
        raise ValueError('Duplicate aggregate section')
    return result


def build(evidence, comparison):
    data = sections(evidence)
    session, = data['session']
    if (session['read_only'], session['default_read_only'], session['isolation']) != ('on', 'on', 'repeatable read'):
        raise ValueError('Read-only repeatable-read evidence required')
    boundaries = data['boundaries']
    if [(b['stocktake_id'], b['stocktake_date']) for b in boundaries] != [(41, '2026-11-04'), (45, '2026-11-24')]:
        raise ValueError('Selected retained boundary pair changed; review a new candidate')
    raw = {r['source_record_ref']: r for s in comparison for r in s['data']}
    controls = []
    for boundary in boundaries:
        r = raw['stocktake:' + str(boundary['stocktake_id'])]
        controls.append({**boundary, 'source_record_ref': r['source_record_ref'],
            'detail_sha256': sorted(p['sha256'] for p in r['manifest']),
            'retained_detail_pages': r['pages'], 'retained_detail_rows': r['occurrences'],
            'canonical_rows_absent_from_retained_detail': r['absent_current_lines'],
            'absent_canonical_source_value': r['absent_current_value'],
            'recorded_detail_source_value': r['raw_value'],
            'detail_minus_header_source_residual': str(Decimal(r['raw_value']) - Decimal(boundary['total_stock_value'])),
            'source_cutoff_instant': None, 'physical_scope_validated': False,
            'approved_boundary_valuation': None})
    return {
        'schema_version': 1, 'purpose': 'W9 NONFINANCIAL candidate interval feasibility/control manifest',
        'status': 'HELD_CANDIDATE_NOT_A_VALIDATED_STOCK_INTERVAL',
        'captured_at': session['captured_at'],
        'selection_reason': 'Both retained 41/45 detail sets already have real-byte transport/parser rehearsal; observed dates are ordered. Pair chosen for controls, not certified compatible inventory.',
        'candidate_interval': {'opening': 'CTB:stocktake:41', 'closing': 'CTB:stocktake:45',
            'opening_business_date': '2026-11-04', 'closing_business_date': '2026-11-24',
            'calendar_date_distance': (date(2026, 11, 24) - date(2026, 11, 4)).days,
            'control_date_buckets': {'opening_date': '2026-11-04', 'strict_interior': '2026-11-05 through 2026-11-23', 'closing_date': '2026-11-24'},
            'approved_movement_interval': None},
        'boundary_controls': controls,
        'known_controls': {k: data[k] for k in ('invoice_headers', 'invoice_lines', 'waste')},
        'control_meaning': 'Dated recorded source values only; headers and lines are not additive. Empty bucket is unobserved, never assumed zero. Heterogeneous quantities not summed. No boundary day is allocated to movements.',
        'holds': HOLDS, 'financially_eligible': False,
        'actual_cogs': None, 'food_cost_percentage': None, 'stock_variance': None,
        'interpolated_balance': None,
    }


if __name__ == '__main__':
    manifest = build(json.loads(INPUTS[0].read_text()), json.loads(INPUTS[1].read_text()))
    manifest['input_provenance'] = [{'path': str(p.relative_to(ROOT)), 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in INPUTS]
    print(json.dumps(manifest, indent=2))
