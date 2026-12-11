# Data pipeline map and defect inventory (11 December 2026)

This map covers every production feed: Lightspeed (Looker webhooks), CTB (daily pull and SFTP),
Tanda and OpenTable. Each feed is traced from trigger to API. The document records field drift,
cross-feed joins and every observed `ingestion_failure` type, then ranks the defects that affect
reported numbers. It is dated evidence, not a design: code establishes capability, and the
numbers are measurements from the production database on 11 December 2026.

**Status: every defect in §5 was put to an independent falsification pass (§5.1).** 17 were
confirmed as stated and 13 only partly; none was refuted outright. Where a claim was only
partly confirmed, the corrected claim in §5.1 overrides the §5 row. Nothing was changed in
production. Before acting on any item, re-run its query or re-read its code.

Conventions:

- Code is at commit `f08a8030` (#338). `B/` means `backend/src/main/java/com/goldys/platform/`.
- All SQL ran in production read-only sessions
  (`PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=60s'`).
- Dates are trading dates (Australia/Melbourne) unless they are marked UTC.
- "LS" means Lightspeed. "Current" means `superseded_at is null` (and `valid_to is null` where
  the table has it).
- Area discovery notes with full queries and per-day tables are in the investigation scratchpad
  (`discovery-{lightspeed,ctb,tanda,opentable,platform,integration}.md`). Those notes are
  session-local. The queries needed to reproduce each claim are quoted here.

## 1. Flow map

Every feed follows the same spine: the trigger writes `raw_record` (bytes and sha256) before
parsing, then the record passes through stages, the bitemporal canonical layer, a resolved
projection, the semantic catalog and the API. The `canonical -> resolved` hop was measured exactly
for every dated domain. Payments matched on 2,004/2,004 days, sale items on 2,003/2,003,
labour on 169/169 date-department rows and reservations on 1,076/1,076 days.
`dated_projection_state` had 0 pending rows. **No projection lag or gap was found. All defects sit
at capture, parsing, source selection or qualification.**

### 1.1 Shared platform

| Step | Code |
|---|---|
| Pull admission. Per-source advisory lock; runs older than 2 h are closed as `RUN_TIMED_OUT` | `B/ingestion/IngestionService.java:169-218`, `:186-190`; `IngestionRunService.java:217-230` |
| Pull execution and raw sink | `B/ingestion/ConnectorRunner.java:46-116`; `RawPayloadService.java:25-59` |
| Push raw capture (left RUNNING until a stage completes) | `B/ingestion/IngestionService.java:292-328` (`ingestDeliveryForProcessing`), `:363-396` (`ingestPush`) |
| Identical-redelivery skip. Applies within 10 min and only when the earlier run has no FAILED stage | `B/ingestion/IngestionService.java:30,342-361` |
| Failed stage becomes `PROCESSING_<STAGE>_FAILED` | `B/ingestion/IngestionRunService.java:111-149` |
| Run status: FAILED = 0 persisted with failures; PARTIAL = failures; notes excluded | `B/ingestion/IngestionRunService.java:177-199`; note types `IngestionFailure.java:52-63` |
| Startup recovery marks every RUNNING run `RUN_INTERRUPTED` | `B/ingestion/IngestionStartupRecovery.java:21-28` → `IngestionRunService.java:232-250` |
| Incident resolution. Proof requires 1 raw record per run and a `PROCESSING_*`/invoice-hold type | `B/ingestion/IngestionIncidentService.java:16-49,247-283` |
| Trust and freshness state (see defect 9) | `B/application/TrustService.java:69-90,253-268` |

### 1.2 Lightspeed (Looker scheduled-plan webhooks)

The JSON envelope `{type, scheduled_plan, attachment.data=CSV, data, form_params}` was identical
in all 194 JSON deliveries.

| Feed | Trigger → raw | Parse (PARSED) | Canonical | Resolved | Semantic → API |
|---|---|---|---|---|---|
| Headline insights `/lightspeed` | `B/api/LightspeedIngestController.java:58-68` → `IngestionService.java:292-328` | `LightspeedInsightsCsvParser.java:32-81`; legacy `Reconciliation*` headers rejected `:72-75` | `CanonicalDailySalesService.java:34` | `DailySalesProjectionListener.java:16` → `DailySalesProjector.java:73-125` → `DailySalesResolver.java:28-76` + `RuleEvaluator.java:11-51` → `resolved_daily_sales` | `MetricCatalog.java:118-150` (SALES_GROSS/NET/GST) → `SalesController.java:26,48`, `MetricQueryController.java:20`, weekly report |
| Sale items `/lightspeed-sale-items` | `LightspeedIngestController.java:123-133` | grain guard `LightspeedSaleItemCsvParser.java:73-90`; parse `:22-71`; service `LightspeedSaleItemIngestService.java:40-101` | `CanonicalSaleItemService.java:26-38` | `SaleItemProjectionListener.java:22` → `SaleItemProjector.java:48-81` → `resolved_sale_item_day` (`resolved_sale_line` is a view) | `MetricCatalog.java:328-380` (SALE_ITEMS_*) → `SaleItemController.java:29-37` |
| Payments `/lightspeed-payments` | `LightspeedIngestController.java:96-107`; `LightspeedPaymentIngestService.java:52-61` | `LightspeedPaymentCsvParser.java:47-104`; row holds `LightspeedPaymentIngestService.java:113-138` | `CanonicalPaymentService.java:28-58` (any changed field throws `PaymentRevisionHeldException` `:44-47`) | `PaymentProjectionListener.java:23-42` → `PaymentProjector.java:53-82` → `resolved_payment_day` | `PaymentMetricExecutor.java:36-71` + `ResolvedPaymentImportQualification.java:27-40` over `PaymentImportIssues.java:13-41` → `PaymentController.java:29-45` |
| Deleted sales | `LightspeedIngestController.java:110-120` | `LightspeedDeletedSaleCsvParser.java:22-61` | `CanonicalDeletedSaleService.java:25-60` | `DeletedSaleProjector.java:48-72` | DELETED_SALES_AMOUNT → `DeletedSaleController.java:30-38` |
| Receipt mapping | `B/api/LightspeedReceiptMappingWebhookController.java:24-39` | `LightspeedReceiptEvidenceIngestService.java:37-127` | `CanonicalReceiptEvidenceIngest.java:21` | `resolved_receipt_mapping` → restores `sale_number` on `resolved_sale_line` | via sale lines |
| Payment recovery | `B/api/PaymentRecoveryController.java:13` | — | `LightspeedPaymentRecovery.java:50-121` | `PaymentProjectionListener.java:28-31` (direct recompute) | — |

No `/lightspeed-products`, `/lightspeed-zreport` or product-catalog delivery has ever reached
production: `raw_record` has 0 rows for `fetcher_identity ilike '%product%' or '%zreport%'`.

### 1.3 CTB

| Path | Trigger → raw | Parse | Canonical | Resolved / consumer | API |
|---|---|---|---|---|---|
| Daily revenue (`ctb-revenue` connector) | `B/ingestion/CtbScheduledPull.java:69-106` (04:00 Melbourne, plus a once-a-day outage retry) → `IngestionService.java:159` → `connectors/ctb/CtbConnector.java:112-180` → `CtbClient.java:503` | `CtbRevenueParser.java:31-59`; completeness `CtbConnector.java:207-218` | `CanonicalDailySalesIngest.java:16` → `CtbRevenueCapturePublisher.java:333-358` (departments summed per date) | `DailySalesProjector.java:74-79` → `resolved_daily_sales` | `SalesController.java:16,26` |
| Sale items (`sale-items:<day>`) | same pull, `CtbConnector.java:262-328` | `CtbSaleItemParser.java:15-49` | `source_product_sale_fact`, `product_mapping`, `canonical_product_sales` (`:320-327`) | `SaleRecipeMatcher.java:22-29` | product/costing views |
| Sale-recipe links | `CtbConnector.java:330-376` | `CtbSaleRecipeLinkParser.java:20-61` | `canonical_sale_recipe_link` | `resolved_sale_recipe_link` | costing |
| Stocktakes and wastage | `CtbConnector.java:134,390-480` | evidence parsers | inventory parent publication | `InventoryProjector.java:19,50` → `resolved_inventory_day` | inventory metrics |
| SFTP invoice CSV | `B/ingestion/CtbSftpPull.java:173-219` (every 15 min) → `SftpDeliveryRecovery.java:53-114` | `CtInvoiceCsvIngestService.java:100-125` → `CtInvoiceCsvParser.java:44-134` | `CanonicalInvoiceService.java:42-120` (id = `nameUUID("invoice:"+supplierRef+"::"+number)` `:52-53`; legacy number-only adoption `:56-65`) | `InvoiceLineMetricsServiceImpl.java:20` | `InvoiceController.java:21`, weekly report |
| SFTP invoice PDF | same poll | `InvoicePdfEnrichmentService.java:54-139` (bare-number ambiguity check `:62-70`) | `invoice_pdf_link`, line enrichment | — | invoices |

### 1.4 Tanda

Trigger: `B/ingestion/TandaScheduledPull.java:9-37` runs only when `tanda.sync-enabled=true`
(default false, `backend/src/main/resources/application.yml:144`). Manual runs go through
`POST /connectors/{source}/run` (`B/api/ConnectorStatusController.java:48`). The path continues
`IngestionService.runScheduledConnector` (`:152-200`) → `ConnectorRunner.execute` (`:73-116`;
raw before parse `:80-93`) → `TandaConnector.fetch` (`:61-80`) over `TandaCapturePlan` (`:30-67`)
→ `TandaPublicationService.verifyAndPublish` (`:118-199`) → `TandaLabourMapper.map` (`:19-61`) →
`CanonicalLabourEntryService.publishTanda` (`:112-188`; guard `validateTanda` `:190-282`) →
`LabourProjector.project` (`:51-104`; any unknown nulls the bucket `:144-158`) →
`ResolvedLabourQuery` (`:19-78`), `LabourMetricExecutor` (`:32-70`), `DerivedMetricExecutor`
(`:98-99,189-230`) → `GET /api/labour/summary` (`LabourController.java:25-31`).

All 650 current canonical labour facts were written by the pre-V128 binary. The last write was
2 Dec 09:15 UTC, and V128 was installed at 09:17. `tanda_labour_capture` has 0 rows, so the V128
publication path has never run in production. Re-running the V128 mapper over the last run's
raw bytes reproduced 650/650 facts with 0 mismatches.

### 1.5 OpenTable

Trigger (manual only): Data health → Sync OpenTable →
`B/api/OpenTableSessionController.java:62-66` → `OpenTableSessionService.java:217` →
`IngestionService.java:138` → `ConnectorRunner.java:42-97` →
`connectors/opentable/OpenTableApiConnector.java:89-174` (half-month windows, limit 1000) → raw
(`:135,310` → `RawPayloadService.java:25-59`) → `OpenTableReservationJsonParser.java:30-171` →
`CanonicalReservationService.java:32-72` (`sameFact` `CanonicalReservation.java:428-526`) →
`ReservationProjectionListener.java:22-35` → `ReservationProjector.java:58-156` →
`resolved_reservation_day` → `MetricCatalog.java:173-240`, `ResolvedReservationQuery.java:39-124`
→ `ReservationController.java:30-46`. There have been 6 runs since 13 Oct and the last was 2 Dec
01:53 UTC.

## 2. Field contracts and observed drift

Method: column or key sets come from `raw_record.payload_bytes`. Fingerprint IDs are md5 of the
sorted columns. The Lightspeed and integration areas hashed differently, so the same set has two
IDs; both are given where they differ. Large Lightspeed payloads (up to 236 MB) were read from
their first 40 KB.

"Handling" values:

- **tolerated**: parsed correctly despite drift.
- **ignored**: never read.
- **held**: publication withheld for review.
- **rejected**: the stage fails.
- **silently dropped/nulled**: data lost without a signal.

### 2.1 Lightspeed

| Feed | Expected fields (parser) | Observed sets (count, Melbourne fetch dates) | Drift and handling |
|---|---|---|---|
| Sale items | Requires only `Sales Data Receipt Line ID` and `Sale Closed Date` (`LightspeedSaleItemCsvParser.java:30`). Reads 24-26 of 113 columns (`:39-66,89,114`). | `acc1e92631`/`cf9c5069` 6 (10 Oct); `30d7989597`/`bfaed891` 40 (10-13 Oct); `1d3d1150fe`/`0c8ecc7c` 24 (15 Oct-2 Nov, 124 cols); `62403b123f`/`2fc1892d` 2 (2 Nov, two-level header); **`601698d1e4`/`2a90aed9` 46 (2 Nov-11 Dec, 113 cols; 38/38 daily deliveries since 3 Nov)** | Payment-join columns (`Saleline Payments Sale Number`, Payment Data) present until 2 Nov. Since 27 Oct they are **rejected** as `UNSAFE_REPORT_GRAIN` (`:80-85`); before that they were **accepted and multiplied split-tender lines** (defect 6). Product Salelines Product ID: **rejected** (`:80-82`). Two-level header: **rejected** with `CONNECTOR_SCHEMA_MISMATCH` (`:30,142-150`). Removing sale number on 2 Nov **silently nulled** `canonical_sale_item.sale_number` for 100% of rows from 27 Oct (for example 10 Dec 1023/1023). `resolved_sale_line` restores it via receipt mapping. Any other absent column becomes null silently (`:192-199`; defect 20). |
| Sale items (values) | `product_number` ← `Products Product Number` (`:44`) | Empty in 0/1912, 0/2344, 0/1997, 0/8024 sampled rows (12 Oct-10 Dec) | **Silently nulled**: 432,321 current 2026 lines have null `product_number`, 0 distinct values. All-time, 51,935 of 1,551,795 rows are populated (older years). SKU is present on 0-55 lines per day. Money `12.2` → `$18.30` and ten-minute bucket `HHmm` → `HH:mm` are **tolerated** (`:92-111,168`). Barcode, staff codes, Total Revenue, Total Cost and GP% are always empty and **ignored**. |
| Headline insights | Exactly 6 headers (`LightspeedInsightsCsvParser.java:24-30,78-79`) | `85e5008122` 19 (22 Sep-6 Oct, reconciliation-date, 0-23 rows, 0 rows on 8 deliveries); `fe80f3eda2` 27 (6 Oct-2 Nov, reconciliation-date, 1 row + totals); **`20479b8c2f` 40 (2 Nov-11 Dec, sale-closed, 1 row)** | Legacy sets are **rejected by today's parser** (`:72-79`), **but the facts they produced before that are still current** for 26 Sep-31 Oct (defect 3). |
| Payments | 27 columns (`LightspeedPaymentCsvParser.java:47-104`) | `37791032b9`/`b7b9815c` in 64 deliveries + 2 corrections, unchanged; `f3d8ba00df`/`fb950845` 2 on 12 Oct = **a deleted-orders report (plan 95099) posted to the payments endpoint** | Header stable. Register names changed on a stable code (§2.5). Any changed field on a known payment is **held** (`CanonicalPaymentService.java:44-47`). The misrouted report stays a permanent "pending" (defect 10). Customer Email, Reconciliation columns, Average Amount and Total With Tip are **ignored**. Report window "3 days": each row is observed up to 3 times. |
| Deleted sales | 41 columns | `fb95084592` 64 (10 Oct-11 Dec) | No drift. Total Cost is blank in 12,986/12,986 rows (**ignored**). Totals are never blank, but would be **zero-filled** (`LightspeedDeletedSaleIngestService.java:59-61`; defect 26). |
| Receipt mapping | 4 columns | `911de05da8` 42 JSON + 4 CSV (2 Nov-11 Dec) | No drift. |
| All sales | 76-77 columns | `2623890d57` 2 (10 Oct only) | One-off. No current consumer beyond `LightspeedAllSalesIngestService`. |

### 2.2 CTB

| Feed | Observed sets | Drift and handling |
|---|---|---|
| SFTP invoice CSV | `b30169ba` (35 cols) on 1,359 raws / 51 payloads (8 Oct-11 Dec); a one-off 7-col CSV `e0e85d94` on 9 Oct (6 raws, 1 row) | No header drift. 9 columns **ignored** by contract (`resources/connectors/ctb-invoice-csv.contract.json`). SupplierCode is empty on 8,463/8,496 rows and OutletCode on 100%, so identity falls back to supplier name. Placeholder values `Invoice='Unknown'` and `Date=1/10/1989` are **tolerated as real**: there is no plausibility bound (`CtInvoiceCsvParser.java:211-228`; defect 13). 3 NUL bytes in bootstrap payload `fad6025a`. |
| Daily revenue | `eef5cf7a` (12 keys), 212 raws (6 Oct-11 Dec); always 2 rows per date (Beverage/Food) | No drift. Department and outlet are read (`CtbRevenueParser.java:52,56`) but **dropped** before canonical (`CtbConnector.java:219-229`). Totals are unaffected because departments are summed. |
| Sale items | `55a787ac` (20 keys), 6,722 raws | No drift; 0 rows with missing keys in 213,953 sampled. `saleDate` is null on 100% of rows and `siteNumber` is always 0 (**ignored**). |
| Stocktake/wastage detail, stocks, suppliers, stocktakes, wastage, recipes, sale-recipe links, invoices-ajax, stock orders, reference data | One fingerprint each for the whole history | No drift. `ctb-stocks` has `\u0000` in `stockDesc`, so a jsonb cast fails unless it is stripped. |

### 2.3 Tanda (26 Nov-2 Dec, 153 runs, 182 distinct payloads, 6,500 pages)

| Feed | Observed | Drift and handling |
|---|---|---|
| Locations, departments, leave, schedules, schedule breaks, shifts, shift breaks | One key fingerprint each, first seen 26 Nov 06:43, last seen 2 Dec 09:15 UTC | No key drift. |
| Timesheet envelope | `9b6870afab` 681 rows; `616901802d` once (29 Nov 23:15 UTC, empty pending envelope without the oncost totals) | **Ignored**: the parser reads only `.shifts` (`TandaLabourMapper.java:95-97`). |
| Users | 3 key sets in every page (salary / hourly_rate / hourly_rate without address) | These vary by person, not over time, and the feed is never parsed. It carries bank, tax, DOB and passcode keys because of `show_wages=true` (`TandaCapturePlan.java:39`; defect 27). |
| Departments (values) | 30 Nov 23:15 UTC: 6 of 7 teams renamed with numeric prefixes (`Bar` → `2. Bar`) and `7. KP` added | The old binary **relabelled** current facts. V128 would **hold** them (`CanonicalLabourEntryService.java:246-250,268-279`). |
| Timesheets and schedules (volume) | Late rows (week of 23 Nov: 2 → 162 shifts by 30 Nov 01:15 UTC) and deletions (7-13 Dec schedules 136 → 45 on 1 Dec) | Pre-V128: superseded (91 withdrawals on 1 Dec). V128 would **hold** in-window deletions (`:230-236`). Each weekly envelope is fetched 7 times; dedup is at `TandaLabourMapper.java:103-111`. |
| Shift values | `employee_id` null/empty/value 1,393/331/69; `start` null 177; `finish` null 449; status APPROVED 988 / PENDING 805; 198/430 rosters unpublished | Status, `last_published_at`, `leave_request_id`, `cost_with_oncosts` and `matched_schedule_id` are **ignored** (`TandaLabourMapper.java:26-58,127-139`). A null start or finish makes hours null, which **blanks** the department-day (defect 8). |

### 2.4 OpenTable (13 Oct-2 Dec, 286 payloads, 48,318 reservation rows)

| Feed | Observed | Drift and handling |
|---|---|---|
| Reservations (GuestCenter v5 JSON) | One 153-key row set (`3705103cb09a`) and one schema (`d43be59aa12e`) in 286/286 payloads | No drift. 59 keys are **ignored**: fees, income and refund totals (defect 28); masked email and phone. Currency `aud`/`AUD` is **tolerated** (normalised, `OpenTableReservationJsonParser.java:235-238`). `tableType` case variants are stored verbatim (`:61`). `tableId` was renumbered in 2026-06. `server` is null in 100% of rows. |
| Reviews | `0e6c2105ef4e` (32 keys, 1,545 rows) | No drift. |

### 2.5 Register names (Lightspeed payments and sale items)

The register code is stable, but Looker re-labels old rows with the current name.

| Code | Old → new | Payments from | Sale items from |
|---|---|---|---|
| `Bar_3` | `Bar 3` → `BAR 3` | 9 Dec | 8 Dec |
| `Goldy_s_3` | `BAR.2` → `BAR 2` | 9 Dec | 8 Dec |
| `Goldy_s_1` | `Goldy's Main Bar` → `BAR 1` (not in the original brief) | 10 Dec | 9 Dec |
| `BAR_4` | new register `BAR 4` | 9 Dec | 9 Dec |

Payments are **held** for review: 260 rows, all metadata-only. Sale items are **superseded**,
because they carry the name only (`LightspeedSaleItemCsvParser.java:55`) and payment identity
uses the code (`LightspeedPaymentCsvParser.java:70-76`). Defect 16 covers the consequence.

## 3. Integration matrix

| Join | Hit rate (per-day range; overall) | Orphans / duplicates (examples) | Evidence |
|---|---|---|---|
| LS sale-item receipt line → receipt mapping line, same date | 100% on every day 27 Oct-10 Dec (45 days; e.g. 5 Dec 3397/3397). 0% before 27 Oct (no mapping feed). | 0 orphan mapping lines; `receipt_number_count = 1` for all 62,870 lines. 27 Oct has 566 lines whose mapping coverage was not separately measured. | Lightspeed `joins.py` over 141,895 current lines and 124,193 mapping rows; `select receipt_number_count, count(*) from resolved_receipt_mapping` |
| Mapping receipt (sale number) → LS payment, same day | 100% every day 25 Oct-10 Dec. Reverse 100% except 15 Nov (649/650). | 1 payment orphan: SP-29 1114012416, $2,600 Prepaid Functions created 15 Nov for a sale closed 14 Nov (defect 15). | full join on `sale_number`, `trading_date` per day |
| LS sale-item `sale_number` (payment-joined reports, 1-26 Oct) → payments | 100% of lines found | **Line amounts multiplied on split-tender sales**: SP-61 0924075912 $27,408 vs $1,713 (×16); SP-9 1022074935 125 vs 25 (×5); SP-229 1002121231 112 vs 56. 0-21 mismatching sales per month 2021-Oct 2026. | Monthly SQL in Lightspeed notes §c (sale sum vs payment sum by `sale_number`) |
| Daily totals: LS sale items vs LS payments vs LS headline | Exact to the cent on every day 1 Nov-10 Dec except 14/15 Nov (±$2,600) | Oct legacy headline facts disagree, e.g. 22 Oct headline 21,460.50 vs items 13,457.41 vs payments 13,357.41. No LS headline fact on 1, 2, 9, 13, 16, 21, 23 or 30 Oct. Partial-window facts on 3, 4, 10, 17, 24 and 31 Oct (223-3,068). | `join-daily.txt`; `canonical_daily_sales` joined to `raw_record` |
| Daily sales LS ↔ CTB (`DailySalesResolver`) | Both present every day 11 Oct-10 Dec; **never equal within $0.01**. Largest gaps: 15 Nov −$4,142.57, 14 Nov +$3,120.56, 27 Nov +$2,875.69. | The `highest` rule silently picks one source (defect 1). LS has no daily-sales rows for Apr-Aug 2026 (defect 4). | `resolution_rule` 4ca7262c `custom/highest`; `RuleEvaluator.java:42` |
| LS product lines ↔ CTB product sales (normalised name, per day) | 95.3-100% of LS revenue per day, 1 Nov-10 Dec; most days ≥ 98.5% | 15 Nov LS-only `el jimador 30ml` 44 ($572); `house vodka 30ml` LS 42 vs CTB 2; 5 Dec margarita CTB 35 vs LS 13. Keys with a quantity mismatch: 0-64 per day. Cause (late-sale day attribution) suspected, not measured. | `resolved_sale_line` vs current `source_product_sale_fact`, CTB notes `join_ls_ctb.txt` |
| LS sale names → CTB recipe link (`recipe_id > 0`) | 74.6-87.6% of name keys per day | Unlinked specials such as `+1 Croquette`, `1 Glass`, `$20 ... Schnitty` | same query, `ls_recipe_link_pct` |
| LS deleted sales → payments | 0 overlap every day (expected) | 12,788 identical versions recorded on 10 Oct (4 per sale); 1-7 per day since | `join-daily.txt` `del_in_pay` |
| LS product identity over time | Not joinable: product number is empty (§2.1) | A rename looks like a new product. Name-change history was not measured. | `count(distinct product_number)=0` |
| CTB invoice CSV header → PDF (`invoice_pdf_link`) | By invoice month: May 171/176 … Oct 264/266, Nov 245/246, Dec 73/73 (99-100% in the SFTP era) | Unlinked: Suzan Dlouhy 73 ($600), 4 Cookers Bulk Oil, Miller Fox 0021, GF Precinct 2627-05456. 84 PDF payloads never linked; 45 links with null logical id. | CTB notes §c |
| CTB invoice logical identity across suppliers | 2 logical ids merge two suppliers each | `7795cd05` 'Unknown' (Dog Street + Garagiste); `6ef6bff3` INV-4416 (Darling Distillery + Darling Spirits). 1,221 of 1,702 current invoices still use legacy number-only identity. | `select logical_entity_id, string_agg(distinct supplier_name) ... having count(distinct supplier_name)>1` |
| Tanda worked shifts ↔ trading days, 1 Nov-10 Dec | Both present on 22/40 days. Labour resolves on 10/40 days, all of them $0 setup shifts (9-19 Nov). **0/21 days resolve from 20 Nov.** | 18 trading days without worked shifts (1-8 Nov, 14-15 Nov, 3-10 Dec) | Tanda notes §6a |
| Tanda worked shift → roster (`matched_schedule_id`) | 156/220 (70.9%). Of matches: same user 156/156, same date 156/156, same team 147/156. | 64 shifts have no roster, including all 19 before 23 Nov. The canonical layer does not use this link. | `identity.py` over run 93805ed4 |
| Tanda shift/schedule `user_id` → users | 430/430 schedules, 220/220 shifts | `employee_id` null on 54/55 users, so there is no payroll key | `identity.py` |
| OpenTable canonical → resolved per day | 1,076/1,076 days equal | 0 duplicate current refs; 26,267 payload ids = 26,267 current; 0 vanished ids | full join SQL in OpenTable notes |
| OpenTable reservation days ↔ sales days | 989/993 days (99.6%) from 18 Mar 2024; 48/1,013 before | Reservations without sales on 1 Apr 2026 (28 bookings), 15 Jun (2) and 16 Jun (1). Only 19 Mar 2024 has sales without reservations. | OpenTable notes |
| Duplicate deliveries (same sha256, separate runs) | LS sale items ×2 on 6 days (28 Oct-2 Nov UTC, all rejected); LS payments ×2 on 9-10 Dec UTC; ×3-4 on the 10 Oct backfill | These follow error responses (Looker retry). Failed identical redeliveries are reprocessed (defect 23). | `raw_record ... group by fetcher_identity, day having count(*)>1` |

## 4. Failure taxonomy

**Inventory status.** Measured directly on 11 Dec with `select f.failure_type, f.note,
r.connector_name, count(*), min(occurred_at)::date, max(occurred_at)::date from
ingestion_failure f join ingestion_run r on r.id = f.ingestion_run_id group by 1,2,3`. The
result is 2,532 rows across 26 (type, note, connector) groups:

| failure_type | note | connector | rows | first | last |
|---|---|---|---:|---|---|
| INVOICE_REVISION_WITHHELD | t | ctb-invoices | 924 | 2026-11-08 | 2026-11-13 |
| PROCESSING_CANONICALIZED_FAILED | f | ctb-invoices | 794 | 2026-11-04 | 2026-11-25 |
| PROCESSING_CANONICALIZED_FAILED | t | ctb-invoices | 510 | 2026-11-08 | 2026-12-07 |
| INVOICE_IDENTITY_WITHHELD | t | ctb-invoices | 48 | 2026-11-25 | 2026-12-07 |
| RECEIPT_EVIDENCE_UNVERIFIED | t | lightspeed-receipt-mapping(-scope) | 46 + 46 | 2026-11-02 | 2026-12-10 |
| SALE_ITEM_METADATA_UNOBSERVED | t | lightspeed-sale-items | 46 | 2026-11-02 | 2026-12-10 |
| CONNECTOR_SCHEMA_MISMATCH | f | ctb-revenue | 26 | 2026-10-08 | 2026-12-07 |
| SFTP_PROCESSING_FAILED | t | ctb-sftp | 16 | 2026-12-03 | 2026-12-07 |
| PROCESSING_PARSED_FAILED | f | lightspeed-sale-items | 14 | 2026-10-27 | 2026-11-02 |
| CONNECTOR_TRUNCATED | f | ctb-revenue | 13 | 2026-11-03 | 2026-11-14 |
| CONNECTOR_AUTH_FAILED | f | ctb-revenue | 10 | 2026-10-02 | 2026-10-02 |
| CONNECTOR_FETCH_FAILED | f | ctb-revenue | 10 | 2026-10-02 | 2026-10-29 |
| INVENTORY_PARENT_CAPTURE_HELD | t | ctb-revenue | 6 | 2026-12-04 | 2026-12-10 |
| RECEIPT_EVIDENCE_UNVERIFIED | t | lightspeed-sales-feed(-scope) | 4 + 4 | 2026-11-02 | 2026-11-02 |
| PROCESSING_CANONICALIZED_FAILED | f | lightspeed-payments | 4 | 2026-12-09 | 2026-12-10 |
| RUN_INTERRUPTED | f | ctb-revenue | 2 | 2026-10-23 | 2026-10-24 |
| PAYMENT_REVISION_HELD | t | lightspeed-payments-correction | 2 | 2026-12-11 | 2026-12-11 |
| RUN_INTERRUPTED / UNEXPECTED | f | ctb-detail-backfill | 1 / 1 | 2026-10-12 | 2026-10-12 |
| PDF_ENRICHMENT_INCOMPLETE | t | ctb-invoice-pdf | 1 | 2026-12-10 | 2026-12-10 |
| PROCESSING_ENRICHED_FAILED | f | ctb-invoice-pdf | 1 | 2026-12-10 | 2026-12-10 |
| SFTP_PROCESSING_INCOMPLETE | f | ctb-sftp | 1 | 2026-12-10 | 2026-12-10 |
| RUN_INTERRUPTED | f | opentable-api | 1 | 2026-10-13 | 2026-10-13 |
| RUN_INTERRUPTED | f | tanda-api | 1 | 2026-12-01 | 2026-12-01 |

Every group here is classified in the table below. The earlier arithmetic reconciliation from
the area inventories agrees with these totals:

- CTB `PROCESSING_CANONICALIZED_FAILED` 1,304 = 344 + 450 + 510.
- `INVOICE_*` 972 = 924 + 48.
- CTB pull 60 = 10 + 10 + 26 + 13 + 1 `UNEXPECTED`.
- SFTP/PDF 19 = 16 + 1 + 1 + 1.
- CTB `RUN_INTERRUPTED` 3 = 2 + 1.
- `RECEIPT_EVIDENCE_UNVERIFIED` 100 = 50 + 50.

Total observed rows: 2,532. This total is pending a direct re-count:
`select failure_type, note, count(*), min(occurred_at), max(occurred_at) from ingestion_failure group by 1,2`.

Classes:

- **FALSE_FLAG**: the flag does not describe a current data problem.
- **NEEDS_REVIEW**: an owner or engineer decision is needed.
- **RECOVERABLE**: a recovery path exists or has already run.
- **NON_RECOVERABLE**: data loss with no path.

| Type (connector) | Note? | Count; date range | Class | Owner action | Recovery path / coverage impact | Raised at |
|---|---|---|---|---|---|---|
| `PROCESSING_CANONICALIZED_FAILED` (lightspeed-payments) | no | 4; 9 Dec 19:02-10 Dec 19:03 UTC | RECOVERABLE (recovered) | None for money | Register-rename revision aborted the import before commit 7c79c172. `LightspeedPaymentRecovery.java:50-118` ran on 11 Dec 00:37 UTC. 8/9/10 Dec payments equal sale items (11,403.23 / 16,847.36 / 16,480.36). Runs stay PARTIAL; duplicate raws feed defect 10. | `IngestionRunService.java:111-124` via `LightspeedPaymentIngestService.java:98-107` |
| `PAYMENT_REVISION_HELD` (lightspeed-payments-correction) | yes | 2 (260 rows); 11 Dec 00:37 UTC | NEEDS_REVIEW | Decide register-rename policy (§7) | 155 rows on 8 Dec, 105 on 9 Dec. All are `register_name` changes; 0 financial. | `LightspeedPaymentRecovery.java:108-114`; `LightspeedPaymentIngestService.java:113-137` |
| `PROCESSING_PARSED_FAILED` (lightspeed-sale-items) | no | 14; 27 Oct 19:03-2 Nov 06:35 UTC | RECOVERABLE (recovered) | Optional close-out | 12 × `UNSAFE_REPORT_GRAIN` + 2 × two-level header (7 payloads × 2). Days 27 Oct-1 Nov were reloaded on 2 Nov from safe exports; totals equal payments exactly. | `LightspeedSaleItemIngestService.java:69-72`; `LightspeedSaleItemCsvParser.java:80-85,142-150` |
| `SALE_ITEM_METADATA_UNOBSERVED` | yes | 46; 2 Nov-10 Dec | FALSE_FLAG | None | Every detail reads "N lines without receipt number and **0 without staff name**". Sale number comes from mapping (100%). `f08a8030` raises this only for missing staff. | `LightspeedSaleItemIngestService.java:79-88` |
| `RECEIPT_EVIDENCE_UNVERIFIED` (receipt-mapping 46, sales-feed 4) | yes | 50; 2 Nov-10 Dec | NEEDS_REVIEW | Decide whether three-way agreement is verification (§7) | Raised constantly on every import. Measured line → receipt → payment agreement is 100% on 45 days, with equal daily sums. | `LightspeedReceiptEvidenceIngestService.java:122-125` |
| `RECEIPT_EVIDENCE_UNVERIFIED` (`-scope` companions) | yes | 50; 2 Nov-10 Dec | FALSE_FLAG | None | Repeats the parent note one-for-one. Fixed by commit 2253b73e. | scope companion raw |
| `PROCESSING_CANONICALIZED_FAILED` (ctb-invoices, payload 8a7c56bf) | no | 344; 4 Nov 18:00-12 Nov 12:15 UTC | RECOVERABLE | Authorise 344 resolution calls | `RECOVERY_PROOF` passes for all 344 against run 1fd5c256 via `POST /api/connectors/runs/{id}/resolution` (`IngestionIncidentController.java:60-68`). Data landed on 8 and 13 Nov. `ingestion_incident_resolution` is empty. | `CtInvoiceCsvIngestService.java:190-209` → `IngestionRunService.java:113-119` |
| `PROCESSING_CANONICALIZED_FAILED` (ctb-invoices, payload 2a6e7cbd) | no | 450; 20 Nov 18:00-25 Nov 10:15 UTC | NEEDS_REVIEW | Review Good Bar Trade placeholder invoice | No proof is possible while the identity hold remains. Paramount 5772205 ($646.78) landed on 25 Nov. | same |
| `PROCESSING_CANONICALIZED_FAILED` (ctb-invoices, hold companions) | yes | 510; 8 Nov-7 Dec | FALSE_FLAG | None | Stage companions of hold notes, reclassified by V142 | V142 |
| `INVOICE_REVISION_WITHHELD` | yes | 924; 8-13 Nov | FALSE_FLAG (stale) | None | Both revisions (CUB 7508761889, Love Shack SI-00010171) accepted on 13 Nov (#266) | `CtInvoiceCsvIngestService.java:139-160` |
| `INVOICE_IDENTITY_WITHHELD` | yes | 48; 25 Nov-7 Dec | NEEDS_REVIEW | Decide number and date of Good Bar Trade 'Unknown' 1/10/1989 ($165.30) | Missing from purchases | `CtInvoiceCsvIngestService.java:139-160`; `CanonicalInvoiceService.java:73` |
| `SFTP_PROCESSING_FAILED` | yes | 16; 3-7 Dec | NEEDS_REVIEW | Same as above | Same held file (c3ca5168). Acknowledged COMPLETE/INVOICE_WITHHELD on 11 Dec 00:30. No current raiser. | historical SFTP poll code; V142 |
| `SFTP_PROCESSING_INCOMPLETE` | no | 1; 10 Dec 18:00:55 UTC | FALSE_FLAG | See invoice 73 | Delivery 575168b9 was an identity HOLD. `f08a8030` maps HELD to `SFTP_DELIVERY_HELD` (note). The underlying event is the next row. | `CtbSftpPull.java:282` (prod build 20765123) |
| `PROCESSING_ENRICHED_FAILED` (ctb-invoice-pdf) | no | 1; 10 Dec 18:00:55 UTC | NEEDS_REVIEW | Approve supplier-qualified PDF match, or retry | Invoice 73 belongs to 2 current invoices, so enrichment refused (`invoice_ingest_flag` AMBIGUOUS_PDF). After a fix: `SftpDeliveryRecovery.authorizeRetry` (`:404+`). | `CtbSftpPull.java:256-259` → `IngestionRunService.java:113-119` |
| `PDF_ENRICHMENT_INCOMPLETE` | yes | 1; 10 Dec | NEEDS_REVIEW | Same event | Same event | `CtbSftpPull.java:260-264` |
| `CONNECTOR_AUTH_FAILED` (ctb-revenue) | no | 10; 2 Oct | RECOVERABLE (recovered) | None | Next full pull. No CTB daily-sales gap 1 Aug-10 Dec. | `CtbConnector.java:113` |
| `CONNECTOR_FETCH_FAILED` (ctb-revenue) | no | 10; 2-29 Oct | RECOVERABLE (recovered) | None | Next daily run; retry `CtbScheduledPull.java:95-106` | `CtbClient.java:299-376`; `CtbConnector.java:159-180` |
| `CONNECTOR_SCHEMA_MISMATCH` (ctb-revenue) | no | 26; 8 Oct-7 Dec | RECOVERABLE (recovered) | None | Non-JSON responses 8-11 Oct, sale-item identity 16 Oct-1 Nov, recipe links 8 Dec. No day gaps. The predicate behind the 8 Dec failure was not reproduced. | `CtbRevenueParser.java:37-42`; `CtbSaleItemParser.java:89-95,123-125`; `CtbConnector.java:351-355` |
| `CONNECTOR_TRUNCATED` (ctb-revenue) | no | 13; 3-14 Nov | RECOVERABLE (recovered) | None | Stocktake re-pulled in full; runs succeed since 16 Nov | `CtbConnector.java:246-250,287-301`; `CtbStocktakeRefresh` |
| `UNEXPECTED` (ctb-detail-backfill) | no | 1; 12 Oct 07:02 | RECOVERABLE (recovered) | None (see defect 22) | "already PARTIAL" 1.5 s after startup recovery closed a live run. Rerun 987cd1f5 succeeded the same day. | `IngestionRun.java:99`; `ConnectorRunner.java:105-112` |
| `INVENTORY_PARENT_CAPTURE_HELD` | yes | 6; 4-10 Dec | NEEDS_REVIEW | Review stocktake 45 (line 640: qty 6, $507) | Valued absence; see `docs/decisions/2026-12-11-ctb-zero-valued-stock-absence.md` | `InventoryParentPublication.java:119-127` |
| `RUN_INTERRUPTED` (ctb-revenue 2, ctb-detail-backfill 1) | no | 3; 12-24 Oct | RECOVERABLE (recovered) | None | Next daily full pull and same-day rerun | `IngestionRunService.java:232-250` |
| `RUN_INTERRUPTED` (tanda-api, run 03ee2740) | no | 1; 1 Dec 03:15 UTC | RECOVERABLE (recovered) | None | Killed by the V126 restart after fetching 44/44 pages. Run e1b89b88 recaptured them 2 min later. No coverage lost. | same |
| `RUN_INTERRUPTED` (opentable-api, run 6dc5313a) | no | 1; 13 Oct 08:14 UTC | RECOVERABLE (recovered) | None for data. Engineering: supersession proof (defect 21). | FULL run 15a0a13c, 20 s later, succeeded. 0 missing ids. Cannot be marked resolved. | same |

Classification conflicts between areas, and how they were resolved:

- **`PAYMENT_REVISION_HELD`**: Lightspeed said NEEDS_REVIEW; integration said FALSE_FLAG.
  NEEDS_REVIEW stands. The amounts are right, but the 260 rows still carry old names, and
  whether a rename may supersede is an unmade owner decision. The integration area itself
  listed that decision as its owner action.
- **`RECEIPT_EVIDENCE_UNVERIFIED`**: integration classified all 100 rows as FALSE_FLAG. They are
  split instead. The 50 scope companions are FALSE_FLAG because they are pure duplicates. The 50
  parent notes are NEEDS_REVIEW: the measured 100% agreement is strong, but lifting the
  qualification is an owner decision (§7), and source population and timezone are not
  independently proven.
- **`SALE_ITEM_METADATA_UNOBSERVED`**: integration said NEEDS_REVIEW (missing staff names);
  Lightspeed said FALSE_FLAG. FALSE_FLAG stands because the stored detail text of all 46 rows
  reports **0** lines without staff name. The integration rationale is contradicted by the data.
- **`RUN_INTERRUPTED` (Tanda)**: Tanda said FALSE_FLAG, integration NON_RECOVERABLE, platform
  RECOVERABLE. RECOVERABLE stands. The interruption was real (a restart killed the run), so it is
  not a false flag. It was recovered 2 minutes later with no loss, so it is not non-recoverable.
  The integration area's NON_RECOVERABLE described the later disabled scheduler (defect 5), which
  is a separate defect and not this failure row.
- **`RUN_INTERRUPTED` (OpenTable)**: OpenTable said RECOVERABLE; integration said
  NON_RECOVERABLE. RECOVERABLE stands, by the same reasoning. The staleness belongs to defect 2.
- **CTB `PROCESSING_CANONICALIZED_FAILED`, `INVOICE_*`, `CONNECTOR_*`**: integration grouped
  these as NEEDS_REVIEW without per-payload evidence and deferred to the CTB area. The CTB split
  stands because it is per-payload: `RECOVERY_PROOF` passes for 344 rows, an identity hold blocks
  450, the 510 are V142 note companions, and day-gap checks show the pull failures healed.
- **`SFTP_PROCESSING_INCOMPLETE`**: platform said NEEDS_REVIEW (from code); CTB said FALSE_FLAG
  (observed row). FALSE_FLAG stands for the observed row. It duplicates the
  `PROCESSING_ENRICHED_FAILED` event, which carries the review. The platform claim that the cause
  "cannot be known" is **partly disproven**: `invoice_ingest_flag` AMBIGUOUS_PDF at 18:00:55.495
  identifies it. The exception text is still not persisted (defect 19).

Types the code can raise but with 0 observed rows in the area inventories. Platform classified
these from code only:

- RECOVERABLE: `RUN_TIMED_OUT`, `EXECUTOR_REJECTED`, `SFTP_LIST_FAILED`, `SFTP_DOWNLOAD_FAILED`,
  `SFTP_RETRY_CHECK_FAILED`.
- NEEDS_REVIEW: `UNCLASSIFIED_SOURCE_FAILURE`, `SFTP_DELIVERY_HELD`, `CTB_REVENUE_CAPTURE_HELD`,
  `TANDA_PUBLICATION_HELD`.
- FALSE_FLAG: `INVENTORY_REPLAY_WITHHELD`.

**Not classified by any area:**

- `PAYMENT_ROWS_QUARANTINED` and `DAILY_SALES_EMPTY_UNVERIFIED`. These are note types in
  `IngestionFailure.java:52-63`, with no rows reported.
- Tanda connector types: `TANDA_NOT_CONFIGURED`, `TANDA_TOKEN_FILE`, `TANDA_TOKEN_REJECTED`,
  `TANDA_ACCESS_DENIED`, `TANDA_RATE_LIMITED`, `TANDA_HTTP_ERROR`, `TANDA_INTERRUPTED`,
  `TANDA_NETWORK_ERROR`, `TANDA_SCHEMA_MISMATCH`, `TANDA_PAGE_LIMIT`, `TANDA_VALIDATION_FAILED`,
  `TANDA_PROOF_FAILED`, `TANDA_CAPTURE_FAILED`. These are raised at `TandaConnector.java:73-135`,
  `TandaClient.java:42-64`, `TandaLabourMapper.java:172` and
  `TandaPublicationService.java:104-116`, with 0 rows.
- `PAYMENT_PUBLICATION_PENDING`. This is not an `ingestion_failure` type. It is a synthetic row
  from the `PaymentImportIssues` HOLDS query (defect 10).

## 5. Ranked defects

Rank = (effect on a reported number) × (frequency). Wrong values outrank missing values shown
as missing; missing values shown as zero count as wrong. Latent and label-only defects rank
last. Duplicates across areas are merged, with the contributing areas named. **All are pending
falsification.**

| # | Defect | Impact on reported numbers | Frequency | Evidence | Areas |
|---|---|---|---|---|---|
| 1 | Daily sales headline uses the `highest` source rule, flipping between CTB and LS per day with `has_conflict=false` | SALES_GROSS/NET/GST and weekly reports. Nov is +$7,183.77 above LS, which equals payments (5 CTB days); 1-10 Dec +$2,587.01 (3 days). Days: 14 Nov +$3,120.56, 27 Nov +$2,875.69, 5 Dec +$2,081.26. In Oct, 19 CTB days and 12 LS days. | Every day with both sources since 11 Oct; about 25% pick CTB | `resolution_rule` 4ca7262c `custom/highest` (since 8 Oct 12:03 UTC); `RuleEvaluator.java:42`; `DailySalesResolver.java:66-73` | integration, lightspeed |
| 2 | Reservations after the last OpenTable capture report covers = 0, not missing; there is no scheduled sync | RESERVATIONS_COVERS/ATTENDED = 0 on 2-10 Dec against 1,675 booked covers (about 1,600 understated at 98% conversion, e.g. 28 Nov 619/629). The dashboard "covers today" shows 0. 157 reservations are stuck in BOOKED. | Continuous since 2 Dec 01:53 UTC; manual only (6 runs since 13 Oct) | `resolved_reservation_day` 2-10 Dec covers 0, booked 130, 166, 343, 545, 234, 78, 36, 44, 99; `ReservationProjector.java:136-155`; `ReservationMetricExecutor.java:49-53`; `DashboardApplicationService.java:164-169` | opentable, integration |
| 3 | Legacy reconciliation-date LS headline facts are still current for 26 Sep-31 Oct | SALES_* for the weeks of 5-29 Oct. **22 Oct +$8,103.09** (21,460.50 resolved vs payments 13,357.41): that is 21 Oct's trade relabelled, with the adjustment applied twice. Other LS-chosen days are off by −288.70 to +48.85. | 25 facts; the `highest` rule selects LS on 11, 14, 15, 18, 19, 20, 22, 25, 28 and 29 Oct | `canonical_daily_sales` ⋈ `raw_record` shows plans 94356/94795 and fingerprint `fe80`/`85e5` for every Oct LS fact. Raw CSV fetched 21 Oct 19:10 UTC: Reconciliation Date 22 Oct, Total Inc Tax $21,766.75, Adj −$306.25. Today's parser would reject it (`LightspeedInsightsCsvParser.java:72-75`). | lightspeed |
| 4 | Daily-sales series changes source by period: LS → LS_PAYMENTS → CTB-only → max | Apr-Sep 2026 resolve from CTB alone, below LS sale items: Apr −1,857; May −2,545; Jun −7,684; Jul −6,218; Aug −5,266; **Sep −32,528**. Year-on-year comparisons mix sources. | 185 CTB-only days (2 Apr-30 Oct); 89 LS_PAYMENTS days (Jan-Mar) | `select resolution_type, authoritative_source, count(*), min(trading_date), max(trading_date) from resolved_daily_sales group by 1,2`. LS daily-sales rows: 0 for Apr-Aug, 2 in Sep, 23 in Oct. | integration |
| 5 | 2025 LS sale-item history is about 99% missing; reported as small numbers | SALE_ITEMS_AMOUNT/QUANTITY, mix and product history for 2025: Jan $2,310 vs payments $490,278; Nov $73,748 vs $646,076. The rehearsal found 369,517 missing identities (about $6.44M). | Every 2025 month | Monthly `canonical_sale_item` vs `canonical_payment`; `lightspeed-history-recovery.md` | lightspeed |
| 6 | Payment-joined LS sale-item reports multiplied split-tender line amounts; those lines are still current | SALE_ITEMS_AMOUNT/QUANTITY, category mix, costing and rankings. **24 Sep +$25,695** (SP-61, ×16); Oct +$834.50 over 12 sales. Historical: 2024-07 +8,519; 2024-11 +8,826.50; 2021-04 +17,122.40. Headline gross is unaffected. | 0-21 sales per month, 2021 to 26 Oct 2026; stopped at the safe report | Monthly SQL in §3 row 3; fingerprints containing `Saleline Payments Sale Number`; `docs/connectors/source-access.md` warns of measure multiplication | lightspeed |
| 7 | Tanda capture stopped on 2 Dec (scheduler disabled), and the V128 guard will hold every capture if it is re-enabled | No worked hours or labour cost for 3-10 Dec (8 trading days, $214,064.85 sales). Labour %, per-cover and variance are missing. Rosters for 3-16 Dec are frozen. No freshness qualification exists (`LabourReportingService.java:51-56`). Re-enabling alone yields `TANDA_PUBLICATION_HELD`, because 650/650 current facts lack revision and team evidence. | Continuous since 2 Dec 09:15 UTC | `ingestion_run` last TANDA run 2 Dec 09:15; `scheduled_definition_observation` TANDA_PULL `enabled=f` 12/12 (7-11 Dec); `TandaScheduledPull.java:10`; `CanonicalLabourEntryService.java:230-241,268-272` | tanda, integration |
| 8 | One unknown shift blanks its department-day, the day and any period total | LABOUR_ACTUAL_HOURS/COST/variance/% unresolved on every day 20 Nov-2 Dec and for every week containing them. 455.48 known hours and $21,077.44 of known wages are hidden across 32 department-days. | 13/13 days; last run had 25 start-null and 18 open shifts | `TandaLabourMapper.java:40,114`; `LabourProjector.java:155-157`; `ResolvedLabourQuery.java:38-41,73-74` | tanda |
| 9 | Freshness threshold is never applied; STALE is never produced | Every 9-day-old reservation figure (and stale labour) carries trust UNKNOWN, not STALE, so dashboards and Ask Goldy's show no staleness warning. This amplifies #2 and #7. | Always, all domains | `TrustService.java:253-268` returns only SOURCE_FAILURE or UNKNOWN and ignores `threshold`; `application.yml` `resolved_reservation_day: 1d` | opentable |
| 10 | The payment coverage warning is permanent and global | Every PAYMENTS_AMOUNT/TIP view and payment relational query says "7 unresolved payment import issue(s) … may affect any selected period". Values are correct. At least 5 of the 7 are false: duplicates b859ed24 and 465eb043 (sha already resolved), misrouted deleted-orders reports 79881cde and dc1d82ed (9/9 sale numbers in `canonical_deleted_sale`), and backfill 53b7b0ee (935,002 current payments). d4cf37cd and f31f644b were not reconciled. | Continuous since 10 Oct | HOLDS run verbatim from `PaymentImportIssues.java:13-41`: the `pending` CTE checks only the stage table, not `ingestion_payment_resolution` (verified in code). Null date means it applies to every range (`:142-160`). | lightspeed, integration |
| 11 | Setup data before 23 Nov is reported as resolved labour | 9-19 Nov resolve at $0.00 labour (single 7.5 h shifts) against $6.8k-$32.3k sales, so labour cost % reads about 0% with no partial flag | 10 days | Canonical WORKED rows for `tanda:5401037` and `tanda:5401007`; schedules have 0 rows before 17 Nov | tanda |
| 12 | A whole CTB invoice CSV failed on one held invoice and was re-ingested every 15 min (fixed in code; never closed out); the stage exception was discarded | Purchases/COGS: 23 invoices ($8,303.37 ex tax) were missing from 5 Nov 05:00 to 8 Nov 13:15 AEDT. Paramount $646.78 was missing 21-25 Nov. The loop created 794 PARTIAL runs and about 1,000 notes. The cause was lost (null failure passed). | 2 payloads; historical | CTB notes §d timeline; fixes #256 a1c961b4, #266 04315749, #277 a9fdff19; `IngestionService.java:445-447` → `IngestionRunService.java:148-149` | ctb, platform |
| 13 | CTB placeholder values are accepted as real, and legacy number-only identity merges suppliers | Coles $26 and Sophie Drodge $275 are dated 1989-10-01, outside every purchases window. Good Bar Trade $165.30 is held. Dog Street 'Unknown' ($275, 11 Sep): $200 line non-current and $75 line under Garagiste, so Sep purchases are understated by about $200-275 and misattributed. | 3 placeholder invoices; 2 merged ids; 1,221 legacy-identity invoices at risk | `canonical_invoice ... invoice_date<'2026-01-01'`; `CtInvoiceCsvParser.java:211-228`; `CanonicalInvoiceService.java:56-65` | ctb |
| 14 | Unpublished draft rosters and PENDING shifts count, and paid-leave cost is discarded | Scheduled and actual hours include 198/430 draft rosters and 62/220 PENDING shifts (121.23 h). $1,214.57 of leave cost (3 × $404.86, 20-22 Nov) is dropped and those days become unresolved. | Every capture | `TandaLabourMapper.java:19-61` ignores `status`/`last_published_at`; `:40` nulls cost when hours are null; disclosed at `LabourReportingService.java:56` | tanda |
| 15 | LS payment created date and sale closed date are different day bases | Payments −$2,600 on 14 Nov and +$2,600 on 15 Nov vs sale items (SP-29 1114012416, Prepaid Functions). Combined with #1, CTB was chosen on 14 Nov and LS on 15 Nov. | 1 sale in 45 days | §3 rows 2 and 4 | lightspeed, integration |
| 16 | Register rename splits register identity across feeds | Register drill-downs show one register under two names: 8 Dec payments `Bar 3`/`BAR.2` vs sale items `BAR 3`/`BAR 2`; 9 Dec `Goldy's Main Bar` vs `BAR 1`. 7 Dec attributes $112.82 to different registers. **Totals unaffected**; no metric groups by register. | 260 held rows; every sale line re-observed through the 3-day window | §2.5; `CanonicalPaymentService.java:44-47` | lightspeed, integration |
| 17 | FOH/BOH labour % are structurally always null | LABOUR_FOH_PERCENT and LABOUR_BOH_PERCENT never return a value, but they are exposed | Always | `DerivedMetricExecutor.java:98-99,196` compares `"FOH"`/`"BOH"`; 0 of 169 `resolved_labour_day` rows match | tanda |
| 18 | PDF enrichment issues: ambiguous invoice number rejects a filename-identified PDF; 2-12 Nov extraction failures were invisible | The Suzan Dlouhy invoice 73 ($600) is not enriched and its delivery is parked. 112 PDFs (89 invoices) were not enriched 2-12 Nov (LLM HTTP 401); 106 flags are unresolved while all 123 runs show SUCCESS. | 1 ambiguity (10 Dec); 11 days of hidden failures | `InvoicePdfEnrichmentService.java:60-70`; `invoice_ingest_flag` AMBIGUOUS_PDF and 113 LLM_EXTRACTION_FAILED | ctb |
| 19 | SFTP and stage exceptions are discarded; single-file push failures report PARTIAL | Diagnostics, not values: the cause of 794 CTB failures was inferred from payload content. Run history shows PARTIAL when 100% of a file failed. | Every SFTP or stage failure | `SftpDeliveryRecovery.java:288-341`; `IngestionRunService.java:61-76,147-149,185-188` | platform, ctb |
| 20 | LS sale-item parser silently nulls absent optional columns | Today it nulls only `sale_number`, which mapping restores. A Looker rename like the 2 Nov one would null amount, tax or quantity without any signal. | Latent; every payload | `LightspeedSaleItemCsvParser.java:30,192-199` | integration |
| 21 | Incident resolution cannot close non-processing failures | Health shows permanent unresolved incidents (OpenTable 6dc5313a, Tanda 03ee2740, CTB interrupted runs) even though data was re-covered | Every interrupted, timed-out or multi-page run | `IngestionIncidentService.java:16-49`; `IngestionRepositories.java:93-104` | opentable, platform |
| 22 | Run lifecycle gaps: startup recovery closes live runs; push runs have no stuck ceiling; the 2 h ceiling is lazy | 12 Oct `ctb-detail-backfill` was closed while still running (UNEXPECTED 1.5 s later). A stalled push run stays RUNNING until restart, then is mislabelled RUN_INTERRUPTED. Magnitude not measured. | 1 observed | `IngestionRunService.java:231-250`; `IngestionService.java:186-190,292-396` | platform, ctb |
| 23 | Duplicate or failed redeliveries are reprocessed; dedupe lasts only 10 min | Inflates failure counts: 14 LS sale-item PARTIALs = 7 payloads × 2; 4 payment PARTIALs = 2 × 2. Feeds #10. | Every Looker retry | `IngestionService.java:30,342-361` (skip requires no FAILED stage; verified) | lightspeed, platform |
| 24 | Historical runs marked SUCCESS with unrecovered FAILED stages; stage ledger contradicts canonical | Run history misstates 10-12 Oct (23 sale-item and 4 payment SUCCESS runs). Raws 14f99563 and 53b7b0ee (PARSED:FAILED) source 47,943 sale items and 935,002 payments. Causes part of #10. | 27 runs (before #295) | Runs-with-failed-stage SQL in Lightspeed notes §d | lightspeed |
| 25 | Hold types outside `NOTE_TYPES` still fail runs | `CTB_REVENUE_CAPTURE_HELD` and `TANDA_PUBLICATION_HELD` would mark runs FAILED/PARTIAL. 0 observed; affects #7 once Tanda is re-enabled. | Latent | `IngestionFailure.java:52-63` (verified); `CtbRevenueCapturePublisher.java:40-43`; `TandaPublicationService.java:220-223` | platform |
| 26 | Projectors and deleted-sale ingest turn missing amounts into 0 | None today: 0 null amounts in 1,021,442 payments, 1,551,795 sale items and 12,986 deleted-sale rows. Breaches "missing stays missing" if one appears. | Latent | `PaymentProjector.java:93-94`; `SaleItemProjector.java:91-92`; `DeletedSaleProjector.java:82-83`; `LightspeedDeletedSaleIngestService.java:59-61` | integration, lightspeed |
| 27 | Tanda users endpoint over-collects staff PII | No number impact. Bank details, tax declaration, DOB, passcode and emergency contacts are retained in 153 copies (21.8 MB) and never parsed. Privacy risk. | Every run | `TandaCapturePlan.java:39`; key names only were inspected | tanda |
| 28 | Product, register and table identity gaps | LS `product_number` is empty in 100% of rows (no product ID; name-only identity). OpenTable `tableType` case splits (`Outdoor` 11,616 vs `outdoor` 3,303). Fees and income fields dropped. CTB department dropped. No metric magnitude. | Persistent | §2.1, §2.2, §2.4 | lightspeed, opentable, ctb |
| 29 | Canonical version churn and older-line gaps | Audit noise only. Tanda 29,487/30,118 re-versions are no-ops. OpenTable 320/1,196 versions change only guest aggregates. LS deleted sales had 12,788 identical versions on 10 Oct. `site_number` is null on 79,025 and the ten-minute bucket on 89,088 older LS lines. Tanda refetches 2.19 of 2.62 MB per run. | Historical / every run | Area notes | tanda, opentable, lightspeed |
| 30 | CTB retry never covers PARTIAL runs and resets on restart | A single failed dataset scope waits about 24 h. Magnitude not measured; no CTB daily-sales gaps were seen 1 Aug-10 Dec. | Not measured | `CtbScheduledPull.java:34-49,95-106` | platform |


### 5.1 Falsification results

An independent agent re-ran each defect's evidence and tried to refute it (alternative
explanations, recovered data, recorded decisions, magnitude). Where the verdict is PARTLY, the
corrected claim replaces the §5 row.

| # | Verdict | Corrected claim (if any) |
|---|---|---|
| 1 | CONFIRMED | Confirmed for Nov-Dec. Frequency is overstated: 1 Nov-10 Dec, 8 of 40 days (20%) pick CTB. In October many 'rule CTB' days had fragmentary LS totals (10 Oct LS 3,068 vs CTB 51,052; 17 Oct 243.50 vs 50,292), so there 'highest' correctly avoided a partial LS feed. Oct CTB-picked days sum +266,396 over LS, which reflects missing LS data, not CTB inflation. Payment-to-LS equality holds at month level only (14 Nov payments 51,945.99 vs LS 54,545.99). |
| 2 | PARTLY | From 2 Dec, every past date reports resolved covers=0 and attended=0, with no staleness signal: 2-10 Dec have 1,675 booked covers on 157 reservations still in BOOKED. The cause is that OpenTable has not been captured since 2 Dec 01:53 UTC. Capture is owner-assisted and manual by recorded design (ADR 0005). The dashboard showing 0 for today is a separate design limit: covers count only seated rows, so today is 0 before service whatever the capture age. |
| 3 | CONFIRMED | As stated. Small additions: LS also resolves on 5-6 Oct, through owner overrides, not the rule. The 22 Oct value is 21 Oct's trade (payments 21,766.75), keyed by its reconciliation date. |
| 4 | CONFIRMED | As stated. |
| 5 | PARTLY | 2025 Lightspeed sale-item history is about 97% missing by value: $185.6k in sale items against $6.44M in payments, a gap of about $6.26M. Jan 2025 shows $2,310 against $490,278. These days are still reported as resolved 'single'. The 369,517 missing identities is a 2 Dec rehearsal count, not a current measurement. |
| 6 | PARTLY | Payment-joined sale-line reports multiplied line amounts by the payment count. 752 current sales (+$220k in total) are exact multiples, Nov 2020 to 24 Oct 2026. Up to 107 sales a month in 2020-21 and 0-24 a month since 2022. Not 0-21 throughout. |
| 7 | PARTLY | Actuals are missing from 2 Dec, not 3 Dec: 2 Dec is also null because capture stopped at 20:15 local time. The hold on re-enable is inferred from code and not observed. tanda_labour_capture has 0 rows, so no capture has ever run under the V128 guard. Because all 650 current facts are legacy, any window over past dates would hit lines 230-241. |
| 8 | CONFIRMED | As stated. |
| 9 | PARTLY | STALE is never produced because staleness detection was deliberately removed in 6ec450ad. The rationale is recorded in docs/decisions/0003-backend-comment-decisions.md:529: recency policies are 'unadopted'. Freshness, not trust, is UNKNOWN, and SOURCE_FAILURE is still raised. This is an unadopted policy gap, not a silent bug. |
| 10 | CONFIRMED | As stated. |
| 11 | PARTLY | On 8 days (9-13 and 17-19 Nov), labour cost resolves to $0 from one $0 7.5h WORKED shift per day against $6.8k-$32.3k gross sales. LABOUR_COST and the cost-per-cover ratios are wrong on those days. No product metric shows a total labour cost % (only FOH/BOH %, which are always null). That these are setup rows is plausible but not proven. |
| 12 | PARTLY | Historical delay, not current missing purchases. Invoices in the stuck payloads arrived late (about $8,751 on 8 Nov, $2,530 on 13 Nov, $646.78 on 25 Nov) and are all current now. 794 PARTIAL runs (344 + 450 on two payloads) remain unresolved. The exception class is still not persisted in current code. |
| 13 | PARTLY | $301 is dated 1989 (confirmed). One genuine cross-supplier merge remains from legacy 8 Oct number-only identity: 'Unknown' hides Dog Street's 11 Sep $275, so Sep purchases are understated by $275. The second merged id (INV-4416) is one supplier under two name spellings with an identical invoice, so that merge is correct. Current code already blocks new cross-supplier adoption. The $165.30 held figure was not reproduced (not measured). |
| 14 | CONFIRMED | As stated. |
| 15 | CONFIRMED | As stated. The per-sale link is inferred from the matching 2,600 amount because Nov sale items carry no sale_number. |
| 16 | CONFIRMED | As stated. |
| 17 | CONFIRMED | As stated. |
| 18 | CONFIRMED | As stated. |
| 19 | CONFIRMED | As stated. |
| 20 | CONFIRMED | As stated. |
| 21 | CONFIRMED | As stated, and also covers zero-evidence auth/fetch failures (ctb-revenue: 19 FAILED runs). |
| 22 | PARTLY | The code facts are accurate, but closing live runs would require two app instances running at once, and no evidence of that exists: none of the 5 interrupted runs wrote after closure. The lazy, pull-only 2h ceiling is a recorded, owner-accepted shortcut and not an unrecorded defect. Remaining real gap: a hung run with no later admission stays RUNNING. Magnitude: 0 observed mislabelled live runs. |
| 23 | PARTLY | Identical redeliveries of a payload whose first run failed are reprocessed because the dedupe excludes failed runs. This doubled failure counts: 7 of 14 lightspeed-sale-items and 2 of 4 lightspeed-payments failed or partial runs are same-minute duplicates. The 10-minute window played no part in the observed cases. |
| 24 | PARTLY | 27 Lightspeed runs from 10-12 Oct are SUCCESS despite a FAILED stage and have no failure rows. 3 of them were later canonicalized from identical bytes, so 24 are unrecovered by byte identity. |
| 25 | CONFIRMED | As stated. |
| 26 | CONFIRMED | As stated. |
| 27 | CONFIRMED | As stated. |
| 28 | PARTLY | product_number is not always empty: it is populated for 51,935 rows (2020-2022) and empty from 2023 on, including all 432,321 rows of 2026. The source column is blank in raw bytes, so this is a source gap, not a dropped field. The tableType case variants are real, but the counts are Outdoor 6,286 vs outdoor 1,846 (current rows), not 11,616 vs 3,303. Dropped fees and departments were not measured. |
| 29 | PARTLY | Tanda re-versions are confirmed as no-ops (29,487 of 30,118). OpenTable re-versions are mostly real field changes: 0 of 1,196 are fully identical, 20 differ only in last_updated_at, and 378 match on core booking fields. Sale-item site_number and ten-minute bucket are null on about 1.49M of 1.55M current lines, all history before Oct-Nov 2026. That is far more than 79,025/89,088. Because site_number is part of the product identity and receipt joins, 'no numbers affected' is unverified. |
| 30 | CONFIRMED | As stated. Note it is a known shortcut introduced 11 Dec (ebed10c9). Gaps caused by it were not measured, since no production run has exercised it. |

## 6. Verdict on the owner's suspicions

**(a) "The same feed arrives with different fields across runs": PARTLY PROVEN.**

- **Proven for Lightspeed, 10 Oct-2 Nov.**
  - Sale items arrived with 5 header sets (116, 117, 124, 113 and a two-level 114-column
    variant).
  - Headline insights arrived with 3 sets (18 → 14 → 6 columns).
  - On 12 Oct a deleted-orders report arrived at the payments endpoint.
  - The harm persists today: the legacy headline facts (#3) and the payment-joined sale lines
    (#6) are still current.
- **Disproven for Lightspeed since 3 Nov.** All 38/38 daily sale-item deliveries since then used
  one set, and payments, deleted sales and receipt mapping never changed.
- **Disproven for CTB.** Each feed has one fingerprint; the only exception is a one-off 7-column
  CSV on 9 Oct.
- **Disproven for Tanda keys.** All 7 parsed objects were stable over 153 runs. The users key-set
  variation is between people, not over time.
- **Disproven for OpenTable.** 153 keys in 286/286 payloads.
- **Value-level drift is real** even where keys are stable:
  - Lightspeed registers renamed on 8-10 Dec, plus the new BAR 4.
  - Tanda teams renamed on 30 Nov.
  - Tanda rows arrive late or are deleted after capture.
  - Lightspeed money and time formats changed (tolerated).
  - Lightspeed product number is always empty.

**(b) "Feeds are not joined properly": PARTLY PROVEN.**

- **Disproven within Lightspeed since 27 Oct.** Line → receipt → payment matched 100% on all
  45 days, and daily sale items = payments = headline to the cent, except the $2,600
  date-basis shift on 14/15 Nov.
- **Disproven from canonical to resolved.** All dated domains match 100% (2,004 / 2,003 / 169 /
  1,076).
- **Proven for older Lightspeed data.** Before 27 Oct the payment-joined reports multiplied
  split-tender lines (24 Sep +$25,695; 0-21 sales per month since 2021).
- **Proven across sources.**
  - LS and CTB daily sales never agree within $0.01, and the `highest` rule picks between them
    silently (Nov +$7,183.77).
  - LS ↔ CTB product names match 95.3-100% of revenue per day; recipe links match 74.6-87.6%.
  - Tanda worked shifts match their roster in 70.9% of cases.
  - Tanda labour resolves on 0/21 days since 20 Nov.
  - CTB legacy invoice identity merges two suppliers in 2 cases.
- **Main cause of wrong numbers.** It is not join logic. It is source selection (#1, #3, #4),
  stale status-bearing feeds shown as zero (#2) and stopped capture (#7).

## 7. Business decisions needed from the owner

None of these are guessed here. Each is needed before the linked defect can be fixed.

1. **Daily sales source of truth (#1, #3, #4).**
   - Should the `highest` rule stay, or should one source be authoritative?
   - Should a gap above a tolerance raise a conflict?
   - Should the legacy LS facts for 26 Sep-31 Oct be withdrawn or replaced with sale-closed
     totals? Replacing them changes 22 Oct by −$8,103.09.
   - Should Apr-Oct 2026 be re-based to LS or keep CTB with a visible source note?
2. **Renamed registers (#16).** Should a name change on an unchanged register code supersede
   the name, or stay held? This decides the 260 rows for 8-9 Dec, `Goldy's Main Bar` → `BAR 1`
   and the new `BAR 4`. Should register identity be the code?
3. **Payment date basis (#15).** Should prepaid or deposit payments report by payment created
   date or sale closed date?
4. **Split-tender inflated sale lines (#6).** Correct them, re-import them, or qualify sale-item
   metrics before 27 Oct?
5. **2025 sale-item recovery (#5).** Approve and run the reviewed `MISSING` mode?
6. **Receipt evidence (#10 family).** Is 100% three-way agreement enough to lift
   `RECEIPT_EVIDENCE_UNVERIFIED`? Should the misrouted 12 Oct deleted-orders deliveries be closed
   as not-a-payment-report?
7. **Category scope.** Do CASH OUT ($1,143 in Nov), RAFFLE TIX ($2,986) and X- FUNCTIONS
   ($11,328.50) count as sales?
8. **Lightspeed product identity (#28).** Add a product ID to the Looker report, or formally
   adopt product name as identity?
9. **Tanda (#7, #8, #11, #14, #17).**
   - Re-enable sync, and at what cadence?
   - Bootstrap or withdraw the 650 pre-V128 facts.
   - Set the Tanda coverage start date (is data before 23 Nov setup data?).
   - Do PENDING shifts, unclocked placeholders, paid leave and draft rosters count?
   - Wages only ($49,763.44) or with oncosts ($65,076.34, +30.8%)?
   - How should salaried or zero-cost shifts be costed (11 shifts)?
   - Does FOH/BOH exist, and how do the 7 teams map to it?
   - Should old or current team names be shown after the 30 Nov renames?
10. **Tanda PII (#27).** Keep capturing wage and PII fields? What retention for existing pages?
11. **OpenTable (#2).**
    - Scheduled sync with a persistent sign-in, or manual with a staleness warning?
    - What maximum age is acceptable?
    - Should past dates without a post-service capture show covers as missing?
    - Do AssumedDone/AssumedSeated (26,881 of 48,318 rows) count as attended?
    - From when is OpenTable the complete booking record (about 18 Mar 2024)?
    - Should fees and income be reported?
    - Should table types be normalised?
12. **Trading calendar.** Were 1 Apr, 15 Jun and 16 Jun 2026 trading days? Which closed days are
    expected, so that "absent" differs from "closed"?
13. **CTB invoices (#12, #13, #18).**
    - Good Bar Trade 'Unknown' 1/10/1989 $165.30: real number and date?
    - Coles 274758141 and Sophie Drodge '# 00226', dated 1989: real dates?
    - Invoice 73 (Suzan Dlouhy vs Bijhan Shayan): confirm these are two invoices.
    - Dog Street vs Garagiste and Darling Distillery vs Darling Spirits: same supplier or
      different?
    - Authorise the 344 incident-resolution calls?
    - Review stocktake 45.
    - Which source and day cutoff govern product-level sales when LS and CTB differ?
    - Is per-department CTB revenue needed?
14. **Run semantics (#19, #21, #22, #25, #30).**
    - Are `CTB_REVENUE_CAPTURE_HELD` and `TANDA_PUBLICATION_HELD` holds or failures?
    - Should a fully failed single-file push be FAILED?
    - What stuck-run ceiling per connector?
    - May a later covering SUCCESS auto-resolve interrupted or timed-out runs?
    - Should CTB PARTIAL scopes retry the same day?

## 8. Not measured and limits

- Run durations, last 30 days (seconds, p50/p95/max): ctb-revenue 2788/3007/3104;
  ctb-sftp 0/1/211; opentable-api 164/166/167; tanda-api 24/32/49; ctb-invoice-pdf 2/14/34;
  all Lightspeed connectors 29 or less. No connector comes near the single 2 h ceiling. The
  slowest, ctb-revenue, peaks at 52 minutes. Runs per connector per day per status and push runs
  left RUNNING were not measured.
- Why stage records show PARSED:FAILED for raws that produced canonical rows (53b7b0ee,
  14f99563). Whether d4cf37cd and f31f644b closed their pending status row by row.
- Field drift inside the 72-236 MB Lightspeed backfill payloads beyond their headers. Values were
  sampled from 4 smaller payloads only. Per-field null-vs-empty rates for all feeds. CTB PDF
  content drift.
- Cause of the LS ↔ CTB daily and product differences (trading-day attribution is suspected).
- The exact exception behind the 794 CTB `PROCESSING_CANONICALIZED_FAILED` rows and the 12/9-12/10
  LS payment failures (stack traces null; logs not read). The predicate behind the 8 Dec CTB
  sale-recipe-link failure.
- Whether published weekly reports or API outputs for Oct and Nov actually contain the #1/#3
  values. This is inferred from `resolved_daily_sales` and `MetricCatalog.java:118-150`; no API
  was called. Whether the UI renders the 7-issue payment notice or any Tanda/OpenTable staleness.
- Why `tanda.sync-enabled` is false, and whether the OpenTable sign-in is valid. Environment files
  were not read. Scheduler state before 7 Dec has no observations.
- V128 Tanda publication on real data (never run); the hold predictions come from code.
- Product-name change history; Tanda leave feed vs leave shifts; Tanda wages vs payroll; Deputy
  era; OpenTable menus; correctness of the 15:00 lunch/dinner split.
- Container restarts before 7 Dec, and the cause of the 13 Oct 08:14 UTC restart.
- This document is not yet linked from `docs/README.md` or `docs/roadmap.md`; only this file was
  written.
