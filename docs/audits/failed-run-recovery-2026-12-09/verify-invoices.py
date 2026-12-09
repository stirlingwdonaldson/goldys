import csv,decimal,pathlib,json,re,datetime,importlib.util,hashlib,io,os

root = pathlib.Path(__file__).resolve().parents[3]
corpus = pathlib.Path(os.environ["GOLDYS_FAILED_DELIVERY_CORPUS"])
s=importlib.util.spec_from_file_location('audit',root/'ops/audits/historical-coverage/audit.py');a=importlib.util.module_from_spec(s);s.loader.exec_module(a)
quote=lambda v:'NULL' if v is None or v=='' else "'"+str(v).replace("'","''")+"'"
def num(v):return 'NULL::numeric' if not v.strip() else str(decimal.Decimal(v.replace(',','').replace('$','')))+'::numeric'
def date(v):
 if not v.strip():return 'NULL::date'
 for f in ('%Y-%m-%d','%d/%m/%Y'):
  try:return quote(datetime.datetime.strptime(v,f).date())+'::date'
  except ValueError:pass
 raise ValueError('unsupported date')
result=[]
for raw in ('007f48a6-7b3a-474b-bcc2-67393fe069dd','02fe1b59-8478-41aa-92d0-696bfc7ec435'):
 b=(corpus/(raw+'.payload')).read_bytes();expected_hash = {'007f48a6-7b3a-474b-bcc2-67393fe069dd':'8a7c56bf911c020ee7989a51d7f8f4c534b81bf4a423a05f5607d39eca07650b','02fe1b59-8478-41aa-92d0-696bfc7ec435':'2a6e7cbdec051401ce97b5e087374c4b1198f877a962ae0ed5b61c7f9fb94194'}[raw]
 if hashlib.sha256(b).hexdigest()!=expected_hash: raise ValueError('Corpus digest mismatch')
 rows=list(csv.DictReader(io.StringIO(b.decode())));headers={};lines=[]
 for r in rows:
  if r['Invoice'].strip().lower() in ('unknown',''):continue
  key=(r['SupplierCode'].strip() or 'name:'+re.sub('[^a-z0-9]+',' ',r['Supplier'].lower()).strip(),r['Invoice'].strip());headers.setdefault(key,r)
  name=re.sub('[^a-z0-9]+',' ',r['StockDescription'].lower()).strip();name=name[4:] if name.startswith('new ') else name
  qty=r['LineQuantity'].strip().split(' ')[0]
  try:decimal.Decimal(qty)
  except decimal.InvalidOperation:qty=''
  lines.append('('+','.join([quote(key[0]),quote(key[1]),quote(name),quote(r['StockCode'].strip()),num(qty),num(r['LineUnitCostExTax']),num(r['LineTotalExTax']),date(r['Date'])])+')')
 hs=[]
 for (supplier,invoice),r in headers.items():hs.append('('+','.join([quote(supplier),quote(invoice),date(r['Date']),date(r['InvoiceDueDate']),num(r['Total']),num(r['InvoiceTotalExTax']),num(r['GST']),num(r['InvoiceFreight'])])+')')
 prefix='WITH expected(supplier,invoice,observed_date,due,total,ex_tax,gst,freight) AS (VALUES '+','.join(hs)+'''), matched AS (SELECT e.*,c.id,c.logical_entity_id,c.raw_record_id,c.invoice_date,c.due_date,c.total_amount,c.amount_ex_tax,c.gst_amount,c.freight_amount FROM expected e LEFT JOIN canonical_invoice c ON c.source_record_ref=e.supplier||'::'||e.invoice AND c.source_system='CTB' AND c.superseded_at IS NULL) '''
 q=prefix+'''SELECT count(*) expected_join_rows,count(DISTINCT id) current_headers,count(*) FILTER(WHERE id IS NULL) missing,count(*) FILTER(WHERE id IS NOT NULL AND (observed_date IS DISTINCT FROM invoice_date OR due IS DISTINCT FROM due_date OR total IS DISTINCT FROM total_amount OR ex_tax IS DISTINCT FROM amount_ex_tax OR gst IS DISTINCT FROM gst_amount OR freight IS DISTINCT FROM freight_amount)) differing_headers,sum(total) expected_inc_tax,sum(total_amount) current_inc_tax FROM matched'''
 lp=prefix+''', expected_lines(supplier,invoice,name,stock,quantity,cost,total,observed_date) AS (VALUES '''+','.join(lines)+'''), wanted AS (SELECT m.logical_entity_id parent,e.name,e.stock,e.quantity,e.cost,e.total,e.observed_date FROM expected_lines e JOIN matched m ON m.supplier=e.supplier AND m.invoice=e.invoice), actual AS (SELECT c.invoice_logical_id parent,c.product_name_key name,c.stock_code stock,c.quantity,c.unit_cost cost,c.line_total total,c.invoice_date observed_date FROM canonical_invoice_line c WHERE c.superseded_at IS NULL AND c.invoice_logical_id IN (SELECT logical_entity_id FROM matched)) '''
 lq=lp+'''SELECT (SELECT count(*) FROM wanted) expected_lines,(SELECT count(*) FROM actual) current_lines,(SELECT count(*) FROM (SELECT * FROM wanted EXCEPT ALL SELECT * FROM actual)t) missing_or_different,(SELECT count(*) FROM (SELECT * FROM actual EXCEPT ALL SELECT * FROM wanted)t) additional_or_different,(SELECT sum(total) FROM wanted) expected_ex_tax,(SELECT sum(total) FROM actual) current_ex_tax'''
 data=a.read('goldys-prod-postgres-1',a.section('snapshot',"SELECT now() captured_at,current_setting('transaction_read_only') read_only,current_setting('default_transaction_read_only') default_read_only")+a.section('headers',q)+a.section('lines',lq));result.append({'raw_id':raw,'sha256':hashlib.sha256(b).hexdigest(),'evidence':data})
print(json.dumps(result,indent=2))
