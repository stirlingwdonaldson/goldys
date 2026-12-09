import argparse
import importlib.util
import json
import pathlib

root = pathlib.Path(__file__).resolve().parents[3]
spec = importlib.util.spec_from_file_location("audit", root / "ops/audits/historical-coverage/audit.py")
a = importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
parser = argparse.ArgumentParser(description="Read-only retained evidence comparison; no recovery authority")
parser.add_argument("--output", type=pathlib.Path, required=True)
parser.add_argument("--container", required=True)
parser.add_argument("--corpus", type=pathlib.Path, required=True)
args = parser.parse_args()
if args.output.exists() or args.output.with_suffix(".sql").exists():
    raise SystemExit("Choose a new output path; prior evidence is immutable")
import csv,io,decimal,hashlib,datetime
corpus=args.corpus
manifest=json.loads((root/'docs/audits/failed-run-recovery-2026-12-09/rehearsal-manifest.json').read_text())
results=[]
q=lambda v:"'"+str(v).replace("'","''")+"'"
def number(v):
 if not v.strip():return 'NULL::numeric'
 n=decimal.Decimal(v.replace('$','').replace(',','').strip());assert n.is_finite();return str(n)+'::numeric'
for entry in manifest:
 if entry['source']!='LIGHTSPEED_SALE_ITEMS':continue
 b=(corpus/(entry['rawId']+'.payload')).read_bytes();assert hashlib.sha256(b).hexdigest()==entry['sha256']
 rows=list(csv.DictReader(io.StringIO(json.loads(b)['attachment']['data'])))
 prefix='Sales Data ' if 'Sales Data Receipt Line ID' in rows[0] else ''
 values=[]
 for i,r in enumerate(rows):
  day=datetime.date.fromisoformat(r[prefix+'Sale Closed Date']);ref=r[prefix+'Receipt Line ID'];assert ref
  values.append('('+','.join([str(i),q(ref),q(day)+'::date',number(r[prefix+'Product Quantity']),number(r[prefix+'Total Inc Tax']),number(r[prefix+'Total Tax'])])+')')
 sql='WITH observed(ordinal,ref,day,quantity,amount,tax) AS (VALUES '+','.join(values)+"""), relevant AS MATERIALIZED (
 SELECT c.* FROM canonical_sale_item c JOIN (SELECT DISTINCT ref FROM observed) o ON c.source_system='LIGHTSPEED' AND c.source_record_ref=o.ref
 ), compared AS (
 SELECT o.ordinal,o.ref,o.day,count(c.id) history_versions,
 count(c.id) FILTER(WHERE ROW(c.trading_date,c.quantity_sold,c.amount,c.total_tax) IS NOT DISTINCT FROM ROW(o.day,o.quantity,o.amount,o.tax)) matching_history,
 count(c.id) FILTER(WHERE c.superseded_at IS NULL) current_versions,
 count(c.id) FILTER(WHERE c.superseded_at IS NULL AND ROW(c.trading_date,c.quantity_sold,c.amount,c.total_tax) IS NOT DISTINCT FROM ROW(o.day,o.quantity,o.amount,o.tax)) matching_current
 FROM observed o LEFT JOIN relevant c ON c.source_record_ref=o.ref GROUP BY o.ordinal,o.ref,o.day)
 SELECT count(*) occurrences,count(DISTINCT ref) identities,min(day) first_date,max(day) last_date,
 count(*) FILTER(WHERE history_versions=0) occurrences_without_history,
 count(*) FILTER(WHERE current_versions=0) occurrences_without_current,
 count(*) FILTER(WHERE current_versions>1) occurrences_with_duplicate_current,
 count(*) FILTER(WHERE matching_current>0) occurrences_matching_current_fields,
 count(*) FILTER(WHERE current_versions>0 AND matching_current=0) occurrences_differing_current_fields,
 count(*) FILTER(WHERE matching_history>0) occurrences_matching_historical_fields FROM compared"""
 mismatch=sql.split(', compared AS (')[0]+""" SELECT o.ordinal,o.ref,o.day source_date,o.quantity source_quantity,o.amount source_amount,o.tax source_tax,c.id current_version_id,c.raw_record_id current_raw_id,c.trading_date current_date,c.quantity_sold current_quantity,c.amount current_amount,c.total_tax current_tax
 FROM observed o JOIN relevant c ON c.source_record_ref=o.ref AND c.superseded_at IS NULL
 WHERE ROW(c.trading_date,c.quantity_sold,c.amount,c.total_tax) IS DISTINCT FROM ROW(o.day,o.quantity,o.amount,o.tax) ORDER BY o.ordinal"""
 data=a.read(args.container,a.section('snapshot',"SELECT now() captured_at,current_setting('transaction_read_only') read_only,current_setting('default_transaction_read_only') default_read_only")+a.section('comparison',sql)+a.section('differences',mismatch))
 results.append(dict(raw_id=entry['rawId'],sha256=entry['sha256'],shortened_headers=not bool(prefix),evidence=data))
 print(entry['rawId'],data[1]['data'])
args.output.write_text(json.dumps({'limitations':['Diagnostic correspondence only. Rejected schema/grain is unverified; column labels are not source authority.','Every source occurrence is compared independently. No unsafe joined financial totals or recovery writes.','Matching fields: raw receipt-line reference, date, quantity, inclusive amount, tax. Other fields and source completeness unverified.'], 'payloads':results},indent=2)+'\n')
