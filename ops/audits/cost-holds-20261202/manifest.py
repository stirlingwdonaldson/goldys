#!/usr/bin/env python3
"""Bounded read-only review evidence; no approval, financial calculation or apply operation."""
import argparse
from collections import Counter
from datetime import date
from decimal import Decimal
import hashlib
import importlib.util
import json
import os
from pathlib import Path

HERE = Path(__file__).resolve().parent

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=True).encode()).hexdigest()

def holds(row):
    result = []
    q, u, c, gross = [None if row[k] is None else Decimal(row[k]) for k in ('quantity','unit_cost','total_cost','gross')]
    if row['product_ref'] is None:
        result.append('native_identity_missing')
    if row['alias_eligible'] is not True:
        result.append('selected_source_scope_or_totals')
    if row['sales_nature'] in (None, 'UNKNOWN'):
        result.append('classification')
    if row['selected_net'] is None:
        result.append('tax_or_selected_basis')
    if any(x is None for x in (q,u,c)):
        result.append('cost_missing')
    if q is not None and q != 0 and u == 0:
        result.append('zero_unit_nonzero_quantity')
    if u is not None and u < 0:
        result.append('negative_unit_cost')
    if q is not None and ((gross is not None and gross != 0 and (gross>0)-(gross<0) != (q>0)-(q<0)) or (c is not None and c != 0 and (c>0)-(c<0) != (q>0)-(q<0))):
        result.append('unsupported_sign')
    if all(x is not None for x in (q,u,c)) and abs(q*u-c)>Decimal('.01'):
        result.append('arithmetic')
    if row['cost_supported'] is not True:
        result.append('v112_cost_unsupported')
    return sorted(result)

def build(rows, binding):
    if len(rows) > 50000:
        raise ValueError('Fact limit exceeded; no complete manifest produced; narrow the date range')
    groups = {}
    for row in rows:
        # Missing native identity is kept per canonical version, never merged by name.
        identity = row['product_ref'] or 'unavailable:version:' + row['version_id']
        key = (row['source_system'],identity,row['trading_date'])
        groups.setdefault(key,[]).append(row)
    manifest = []
    counts = Counter()
    for key, facts in sorted(groups.items()):
        facts = sorted(facts,key=lambda r:r['version_id'])
        flags = sorted({flag for r in facts for flag in holds(r)})
        counts.update(flags)
        manifest.append(dict(source=key[0],identity=key[1],day=key[2],observations=len(facts),holds=flags,evidence_sha256=digest(facts),facts=facts))
    return dict(binding=binding,groups=manifest,manifest_sha256=digest(dict(binding=binding,groups=manifest))), dict(identity_days=len(manifest),held_identity_days=sum(bool(g['holds']) for g in manifest),observed_days=len({r['trading_date'] for r in rows}),observations=len(rows),identity_day_holds=dict(sorted(counts.items())),fact_holds=dict(sorted(Counter(flag for r in rows for flag in holds(r)).items())))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--from-date',required=True)
    parser.add_argument('--to-date',required=True)
    parser.add_argument('--private-dir',required=True,type=Path)
    args = parser.parse_args()
    start,end = date.fromisoformat(args.from_date),date.fromisoformat(args.to_date)
    if not 0 <= (end-start).days < 366:
        parser.error('Select an inclusive range of 1–366 days')
    private = args.private_dir.resolve()
    if private.exists() or not str(private).startswith('/tmp/'):
        parser.error('Use a new private directory beneath /tmp')
    private.mkdir(mode=0o700)
    spec = importlib.util.spec_from_file_location('coverage_audit', HERE.parent/'historical-coverage'/'audit.py')
    audit = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(audit)
    query = (HERE/'manifest.sql').read_text().format(from_date=start.isoformat(),to_date=end.isoformat())
    sections = audit.read('goldys-prod-postgres-1', audit.section('snapshot', "SELECT now() captured_at,current_setting('transaction_read_only') read_only,current_setting('default_transaction_read_only') default_read_only,current_setting('transaction_isolation') isolation")+'\n'+audit.section('facts',query))
    snapshot, rows = sections[0]['data'][0], sections[1]['data']
    binding = dict(from_date=start.isoformat(),to_date=end.isoformat(),sql_sha256=hashlib.sha256(query.encode()).hexdigest(),script_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),snapshot=snapshot)
    manifest, aggregate = build(rows,binding)
    target=private/'manifest.json'
    fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,'w') as stream:
        json.dump(manifest,stream,indent=2)
    aggregate.update(binding=binding,manifest_sha256=manifest['manifest_sha256'],limitations=['Retained current CTB observations only; no source population or first-use certification.','Holds overlap; identity/day union counts are not financial exposure.','Tax hold includes selected-source mismatch; classification comes from existing resolved policy gates.','No classifications approved, recipe costs substituted, source pulls or writes performed.'])
    print(json.dumps(aggregate,indent=2))

if __name__=='__main__':
    main()
