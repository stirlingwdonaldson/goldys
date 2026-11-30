"""Read-only verification of the authorized history recovery. Never performs an import."""
import csv
import hashlib
import io
import json
import subprocess
from decimal import Decimal
from pathlib import Path

ROOT = Path('/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads')
OUT = Path('/tmp/goldys-history-operation-20261130')
BASELINE = Path('/tmp/goldys-history-rehearsal-20261126/baseline.ndjson')
MANIFEST = Path(__file__).resolve().parents[3] / 'backend/src/main/resources/lightspeed-history-20261126.json'
SCOPE = "source_system='LIGHTSPEED' and (trading_date between '2025-01-01' and '2025-12-31' or trading_date='2023-12-31')"


def query(sql):
    return subprocess.check_output([
        'docker', 'exec', '-i', '-e',
        'PGOPTIONS=-c default_transaction_read_only=on -c statement_timeout=120000',
        'goldys-prod-postgres-1', 'psql', '-X', '-qAt', '-U', 'goldys', '-d', 'goldys',
        '-v', 'ON_ERROR_STOP=1', '-f', '-'
    ], input=sql, text=True)


def rows(sql):
    return list(csv.DictReader(io.StringIO(query('COPY (' + sql + ') TO STDOUT CSV HEADER;'))))


def main():
    manifest = json.loads(MANIFEST.read_text())
    checksums = json.loads(Path('/tmp/goldys-history-comparison-20261126/source-checksums.json').read_text())
    assert len(checksums) == 15
    assert all(hashlib.sha256((ROOT / f['file']).read_bytes()).hexdigest() == f['sha256'] for f in checksums), 'Original checksum changed'
    expected, source_hash = {}, {}
    for entry in manifest['files']:
        path = ROOT / entry['file']
        assert hashlib.sha256(path.read_bytes()).hexdigest() == entry['sha256'], 'Original changed'
        with path.open(newline='') as handle:
            for row in csv.DictReader(handle):
                ref = row['Sales Data Receipt Line ID']
                assert ref not in expected, 'Duplicate source identity'
                expected[ref] = row
                source_hash[ref] = entry['sha256']
    assert len(expected) == 411260
    actual = rows('select source_record_ref,trading_date,item_name,quantity_sold,amount,total_tax,raw_record_id from canonical_sale_item where superseded_at is null and ' + SCOPE)
    assert len(actual) == 411260, 'Recovery incomplete: current identity count differs'
    assert {r['source_record_ref'] for r in actual} == expected.keys(), 'Exact identity mismatch'
    raws = {r['id']: r for r in rows("select id,payload_sha256,encode(sha256(payload_bytes),'hex') actual_hash from raw_record where fetcher_identity='lightspeed-history-recovery'")}
    baseline = [json.loads(line) for line in BASELINE.read_text().splitlines()]
    old_refs = {r['source_record_ref'] for r in baseline}
    corrections = {c['source_record_ref'] for c in manifest['corrections']}
    financial_diffs, names, provenance = [], [], 0
    for row in actual:
        ref = row['source_record_ref']
        original = expected[ref]
        if row['trading_date'] != original['Sales Data Sale Closed Date'] or any(
            Decimal(row[a]) != Decimal(original[b]) for a, b in [
                ('quantity_sold', 'Sales Data Product Quantity'),
                ('amount', 'Sales Data Total Inc Tax'), ('total_tax', 'Sales Data Total Tax')]):
            financial_diffs.append(ref)
        if row['item_name'] != original['Products Product Name']:
            names.append(ref)
        if ref not in old_refs or ref in corrections:
            raw = raws[row['raw_record_id']]
            assert raw['payload_sha256'] == raw['actual_hash'] == source_hash[ref], 'Provenance mismatch'
            provenance += 1
    assert not financial_diffs, 'Financial/date mismatch'
    assert provenance == 369531
    assert len(names) == 10
    # IDs are numeric source keys from the reviewed fixture, never user-supplied SQL.
    assert all(ref.isdigit() for ref in old_refs)
    refs_sql = ','.join("'" + ref + "'" for ref in sorted(old_refs))
    versions = [json.loads(line) for line in query(
        "select to_jsonb(c)::text from canonical_sale_item c where source_system='LIGHTSPEED' and source_record_ref in (" + refs_sql + ');').splitlines()]
    by_id = {r['id']: r for r in versions}
    current = {r['source_record_ref']: r for r in versions if r['superseded_at'] is None}
    mutable = {'id','recorded_at','superseded_at','raw_record_id','quantity_sold','amount','total_tax'}
    for old in baseline:
        retained = by_id[old['id']]
        ref = old['source_record_ref']
        assert {k:v for k,v in retained.items() if k != 'superseded_at'} == {k:v for k,v in old.items() if k != 'superseded_at'}, 'Old history changed'
        if ref in corrections:
            assert retained['superseded_at'] is not None
            assert current[ref]['id'] != old['id']
            assert {k:v for k,v in current[ref].items() if k not in mutable} == {k:v for k,v in old.items() if k not in mutable}, 'Correction changed other fields'
        else:
            assert current[ref] == old, 'Retained row changed'
    # No recovered or corrected identity may have additional recovery-created versions.
    version_counts = rows("select count(*) versions, count(*) filter(where superseded_at is not null) superseded from canonical_sale_item where raw_record_id in (select id from raw_record where fetcher_identity='lightspeed-history-recovery')")
    assert version_counts == [{'versions':'369531','superseded':'0'}]
    annual = rows("select sum(quantity_sold) quantity,sum(amount) amount,sum(total_tax) tax from canonical_sale_item where superseded_at is null and source_system='LIGHTSPEED' and trading_date between '2025-01-01' and '2025-12-31'")[0]
    assert [Decimal(annual[k]) for k in ['quantity','amount','tax']] == list(map(Decimal,['454317','6440790.38','583412.68']))
    mismatched_days = rows("select coalesce(c.trading_date,r.trading_date) day from (select trading_date,sum(quantity_sold) quantity,sum(amount) amount from canonical_sale_item where superseded_at is null and " + SCOPE + " group by trading_date) c full join (select trading_date,sum(quantity) quantity,sum(amount) amount from resolved_sale_item_day where trading_date between '2025-01-01' and '2025-12-31' or trading_date='2023-12-31' group by trading_date) r using(trading_date) where c.quantity is distinct from r.quantity or c.amount is distinct from r.amount")
    assert not mismatched_days, 'Daily projections differ'
    parma = rows("select item_name,sum(quantity_sold) quantity from resolved_sale_line where source_system='LIGHTSPEED' and trading_date between '2025-01-01' and '2025-12-31' and lower(item_name) like '%parma%' group by item_name order by item_name")
    expected_parma = {'Parma':'11000','Chicken Parma':'4986','Eggplant Parma':'3262','$20 Parma Special':'2285','$20 Eggplant Parma Special':'373','F - Parma Sanga':'145','No Parma Sauce':'534'}
    assert {r['item_name']:Decimal(r['quantity']) for r in parma} == {k:Decimal(v) for k,v in expected_parma.items()}
    result = {'original_checksums_unchanged':15,'current_identities':len(actual),'recovered':369517,'corrected':14,'provenance_verified':provenance,'financial_mismatches':financial_diffs,'retained_name_difference_ids':names,'metadata_and_history_preserved':True,'annual':annual,'daily_projection_mismatches':mismatched_days,'resolved_parma':parma,'recovery_version_counts':version_counts}
    OUT.mkdir(mode=0o700,exist_ok=True)
    (OUT/'production-verification.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))


if __name__ == '__main__':
    main()
