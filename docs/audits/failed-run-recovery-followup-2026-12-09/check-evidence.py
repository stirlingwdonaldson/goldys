import collections
import json
from pathlib import Path

root = Path(__file__).parent

def read(name):
    return json.loads((root / name).read_text())

def sections(name):
    return {s['section']: s['data'] for s in read(name)}

account = read('accounting.json')
assert len(account['runs']) == len({r['id'] for r in account['runs']}) == 1542
assert dict(collections.Counter(r['outcome'] for r in account['runs'])) == account['counts']
assert account['counts'] == {'ALREADY_PROCESSED': 806, 'INTENTIONALLY_HELD': 512, 'QUALIFIED': 140, 'BLOCKED': 84}
delta = read('inventory-delta.json')
assert not any(delta[k] for k in ['added_failed_runs', 'changed_failed_runs', 'removed_failed_runs', 'running'])
assert delta['proof_runs'] == 806 and not delta['run_evidence_changed']
assert delta['raw_integrity'] == [{'bytes': 1008658678, 'records': 59634, 'bad_hash': 0, 'bad_length': 0, 'missing_bytes': 0}]
stock = sections('stock-comparison.json')
assert len(stock['parents']) == len({r['capture_id'] for r in stock['parents']}) == 29
assert len(stock['pages']) == len({r['raw_id'] for r in stock['pages']}) == 88
assert len(stock['differences']) == len({(r['parent_id'], r['line_id']) for r in stock['differences']}) == 897
assert sum(p['members'] for p in stock['parents']) == 13738
assert sum(p['prior_members'] for p in stock['parents']) == 14327
assert sum(p['occurrences'] for p in stock['parents']) == 13801
assert len(stock['duplicates']) == 63
assert all(r['occurrences'] == 2 and r['distinct_original_texts'] == r['distinct_json_values'] == 1 for r in stock['duplicates'])
for p in stock['parents']:
    pages = [x for x in stock['pages'] if x['capture_id'] == p['capture_id']]
    assert [x['page_ordinal'] for x in pages] == list(range(p['pages']))
    assert all(x['integrity_ok'] for x in pages)
    assert {x['advertised'] for x in pages} == {p['occurrences']}
    assert sum(x['occurrences'] for x in pages) == p['occurrences']
    assert p['header_date_matches'] and p['prior_date_mismatches'] == 0
    c = p['comparisons']
    assert p['members'] == c.get('UNCHANGED_FIELDS', 0) + c.get('CHANGED_FIELDS', 0) + c.get('ADDED', 0)
    assert p['prior_members'] == c.get('UNCHANGED_FIELDS', 0) + c.get('CHANGED_FIELDS', 0) + c.get('MISSING', 0)
ls = read('lightspeed-comparison.json')['payloads']
assert len(ls) == len({p['sha256'] for p in ls}) == 7
refs = set()
for p in ls:
    s = {x['section']: x['data'] for x in p['evidence']}
    c = s['comparison'][0]
    assert c['occurrences_without_current'] == c['occurrences_without_history'] == c['occurrences_with_duplicate_current'] == 0
    assert c['occurrences_matching_current_fields'] + c['occurrences_differing_current_fields'] == c['occurrences']
    assert len(s['differences']) == c['occurrences_differing_current_fields']
    refs.update(r['ref'] for r in s['differences'])
assert len(refs) == 23
req = sections('source-requests.json')['source_requests']
assert len(req) == len({r['id'] for r in req}) == 84
assert sum(r['connector_name'] == 'ctb-revenue' and not r['retained_datasets'] for r in req) == 19
assert sum(r['connector_name'] == 'ctb-sftp' for r in req) == 16
for name in ['stock-comparison.json', 'source-requests.json', 'projections.json', 'interrupted-projections.json']:
    snap = sections(name)['snapshot'][0]
    assert snap['read_only'] == snap['default_read_only'] == 'on'
print('PASS: accounting, source-request scope, stock pages/members/duplicates and Lightspeed occurrence controls')
