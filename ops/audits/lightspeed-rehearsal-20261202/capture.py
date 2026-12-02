#!/usr/bin/env python3
"""Capture a private, read-only Lightspeed rehearsal fixture; never apply repairs."""
import argparse
import csv
import hashlib
import importlib.util
import json
import os
from pathlib import Path
from decimal import Decimal

ROOT = Path(__file__).resolve().parents[3]
MANIFEST = ROOT / 'backend/src/main/resources/lightspeed-history-20261126.json'
ORIGINALS = Path('/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads')
SCOPE = "c.source_system='LIGHTSPEED' AND (c.trading_date BETWEEN DATE '2025-01-01' AND DATE '2025-12-31' OR c.trading_date=DATE '2023-12-31' OR c.source_record_ref IN (SELECT ref FROM manifest_refs))"


def source_controls():
    manifest = json.loads(MANIFEST.read_text())
    expected = {}
    files = []
    for entry in manifest['files']:
        path = ORIGINALS / entry['file']
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if digest != entry['sha256']:
            raise ValueError('Retained export checksum changed')
        with path.open(newline='') as handle:
            rows = list(csv.DictReader(handle))
        sums = {key: Decimal(0) for key in ('quantity', 'amount', 'tax')}
        for row in rows:
            ref = row['Sales Data Receipt Line ID']
            if not ref.isdigit() or ref in expected:
                raise ValueError('Invalid or duplicate source identity')
            expected[ref] = row
            for key, column in [('quantity', 'Sales Data Product Quantity'), ('amount', 'Sales Data Total Inc Tax'), ('tax', 'Sales Data Total Tax')]:
                sums[key] += Decimal(row[column])
        if len(rows) != entry['rows'] or any(sums[k] != Decimal(entry[k]) for k in sums):
            raise ValueError('Retained export controls changed')
        files.append({'file': entry['file'], 'sha256': digest, 'bytes': path.stat().st_size, 'rows': len(rows), **{k: str(v) for k, v in sums.items()}})
    return manifest, expected, files



def review_financials(current, expected, manifest):
    corrections = {row['source_record_ref']: row for row in manifest['corrections']}
    differences = approved = names = 0
    columns = [('quantity_sold', 'Sales Data Product Quantity'), ('amount', 'Sales Data Total Inc Tax'), ('total_tax', 'Sales Data Total Tax')]
    for row in current:
        source = expected.get(row['source_record_ref'])
        if source is None:
            continue
        names += row['item_name'] != source['Products Product Name']
        if all(row[key] is not None and Decimal(str(row[key])) == Decimal(source[column]) for key, column in columns):
            continue
        differences += 1
        correction = corrections.get(row['source_record_ref'])
        if correction is None:
            continue
        fields = correction['fields']
        if (row['id'] == correction['expected_version_id']
                and row['raw_record_id'] == correction['expected_raw_record_id']
                and source['Sales Data Sale Closed Date'] == correction['closed_date']
                and all(row[key] is not None
                        and Decimal(str(row[key])) == Decimal(str(fields[key]['before']))
                        and Decimal(source[column]) == Decimal(str(fields[key]['after']))
                        for key, column in columns)):
            approved += 1
    return {'financial_differences': differences, 'reviewed_corrections': approved,
            'unapproved_financial_differences': differences - approved,
            'retained_name_differences': names}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    if output.parent != Path('/tmp') or output.exists():
        raise ValueError('Output must be a new direct child of /tmp')
    os.umask(0o077)
    output.mkdir(mode=0o700)
    manifest, expected, files = source_controls()
    spec = importlib.util.spec_from_file_location('coverage_audit', ROOT / 'ops/audits/historical-coverage/audit.py')
    audit = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(audit)
    refs = json.dumps(sorted(expected), separators=(',', ':'))
    cte = "WITH manifest_refs AS MATERIALIZED (SELECT jsonb_array_elements_text($refs$" + refs + "$refs$::jsonb) ref) "
    queries = [audit.section('snapshot', "SELECT now() captured_at,current_setting('transaction_read_only') read_only,current_setting('default_transaction_read_only') default_read_only,current_setting('transaction_isolation') isolation,version() database_version"),
               audit.section('schema', "SELECT version,checksum FROM flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1"),
               audit.section('current', cte + 'SELECT to_jsonb(c) fact FROM canonical_sale_item c WHERE c.superseded_at IS NULL AND ' + SCOPE + ' ORDER BY c.source_record_ref,c.id'),
               audit.section('history', cte + 'SELECT to_jsonb(c) fact FROM canonical_sale_item c WHERE ' + SCOPE + ' ORDER BY c.source_record_ref,c.recorded_at,c.id'),
               audit.section('raw_integrity', cte + ", selected_raw AS MATERIALIZED (SELECT DISTINCT c.raw_record_id FROM canonical_sale_item c WHERE " + SCOPE + ") SELECT count(*) references,count(*) FILTER(WHERE r.id IS NULL) missing_raw,count(*) FILTER(WHERE r.payload_sha256 IS DISTINCT FROM encode(sha256(r.payload_bytes),'hex') OR r.payload_byte_length IS DISTINCT FROM octet_length(r.payload_bytes)) invalid_raw FROM selected_raw c LEFT JOIN raw_record r ON r.id=c.raw_record_id"),
               audit.section('unaffected', "SELECT 'canonical_payment' dataset,count(*) rows,encode(sha256(convert_to(string_agg(to_jsonb(t)::text,E'\\n' ORDER BY t.id),'UTF8')),'hex') sha256 FROM canonical_payment t WHERE superseded_at IS NULL AND trading_date BETWEEN DATE '2025-01-01' AND DATE '2025-12-31' UNION ALL SELECT 'resolved_daily_sales',count(*),encode(sha256(convert_to(string_agg(to_jsonb(t)::text,E'\\n' ORDER BY trading_date),'UTF8')),'hex') FROM resolved_daily_sales t WHERE trading_date BETWEEN DATE '2025-01-01' AND DATE '2025-12-31'")]
    sql = '\n'.join(queries)
    (output / 'capture.sql').write_text(sql)
    # Existing audited helper sends SQL on stdin with forced read-only and bounded timeouts.
    original_run = audit.subprocess.run
    def diagnostic_run(*pargs, **kwargs):
        result = original_run(*pargs, **kwargs)
        if result.returncode:
            (output / 'database-error.private.txt').write_text(result.stderr)
            print('Read-only capture failed; private diagnostics retained; statement_timeout=' + str('statement timeout' in result.stderr))
        return result
    audit.subprocess.run = diagnostic_run
    result = {row['section']: row['data'] for row in audit.read('goldys-prod-postgres-1', (output / 'capture.sql').read_text())}
    snapshot = result['snapshot'][0]
    if snapshot['read_only'] != 'on' or snapshot['default_read_only'] != 'on' or snapshot['isolation'] != 'repeatable read':
        raise ValueError('Read-only snapshot guarantee missing')
    current = [row['fact'] for row in result['current']]
    history = [row['fact'] for row in result['history']]
    refs_current = [row['source_record_ref'] for row in current]
    if len(set(refs_current)) != len(refs_current):
        raise ValueError('Duplicate current source identity')
    unknown = set(refs_current) - expected.keys()
    conflicts = sum(row['trading_date'] != expected[row['source_record_ref']]['Sales Data Sale Closed Date'] or row['site_number'] not in (None, 96181) for row in current if row['source_record_ref'] in expected)
    baseline = ''.join(json.dumps(row, sort_keys=True, separators=(',', ':')) + '\n' for row in current)
    history_bytes = ''.join(json.dumps(row, sort_keys=True, separators=(',', ':')) + '\n' for row in history)
    (output / 'baseline.ndjson').write_text(baseline)
    (output / 'history.ndjson').write_text(history_bytes)
    financial = review_financials(current, expected, manifest)
    summary = {**financial, 'policy': 'lightspeed-rehearsal-20261202-v1', 'snapshot': snapshot, 'schema': result['schema'], 'read_options': audit.OPTIONS, 'capture_script_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), 'manifest_sha256': hashlib.sha256(MANIFEST.read_bytes()).hexdigest(), 'files': files, 'source_rows': len(expected), 'baseline_current_rows': len(current), 'baseline_history_rows': len(history), 'baseline_sha256': hashlib.sha256(baseline.encode()).hexdigest(), 'history_sha256': hashlib.sha256(history_bytes.encode()).hexdigest(), 'missing_identities': len(expected.keys() - set(refs_current)), 'unexpected_current_identities': len(unknown), 'date_site_conflicts': conflicts, 'raw_integrity': result['raw_integrity'], 'unaffected': result['unaffected']}
    (output / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary, indent=2))
    if unknown or conflicts or financial['unapproved_financial_differences'] or any(r['missing_raw'] or r['invalid_raw'] for r in result['raw_integrity']):
        raise ValueError('Baseline held; inspect private evidence before rehearsal')


if __name__ == '__main__':
    main()
