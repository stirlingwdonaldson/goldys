# Exact source evidence requests

These are collection requests for the proposed records-needing-review area, not
instructions to retry, import, contact vendors or change production. Current owner
response: invoice identity and external-report versions are unknown. Keep those gaps
visible. Use normal approved source access; never request passwords/tokens in chat.

## Held invoice

Request original supplier invoice/PDF or a CTB correction/audit record linking first
occurrence/six lines of digest
`2a6e7cbdec051401ce97b5e087374c4b1198f877a962ae0ed5b61c7f9fb94194` (example raw
`02fe1b59-8478-41aa-92d0-696bfc7ec435`) to supplier-qualified invoice number, actual
invoice date, outlet and document ID. The exporter shows Good Bar Trade, blank supplier
code, `Unknown`, 1 October 1989 and $165.30; none supplies trustworthy identity.
Prior exact PDF-name metadata lookup found no link; absence under other identifiers
was not proved. Normal CTB invoice search/original supplier document is the supported
investigation path. No original document was newly located.

Accept only an exact six-line multiset mapping with stock/description, unit, signed
quantity, unit cost, line amount, tax/header totals and duplicate occurrences. Require
source evidence stating duplicate, corrected invoice or invalid export. Similar amounts,
filenames and the separately observed INV102334 do not establish equivalence. Preserve
Paramount 5772205 and all history. Changed bytes are new evidence, not identical-byte
incident closure. No correction is ready to rehearse/apply.

## Stocktakes

Use every `parents` entry in [stock comparison](stock-comparison.json): capture UUID,
manifest, parent ID, header raw UUID, accepted date and ordered page IDs/hashes.
For every `differences` entry request source audit/correction records keyed by
`(parent_id,line_id)` with old/new date, quantity, cost, value, units, stock/recipe ID,
area and source revision. Distinguish 696 missing, 107 added and 94 changed members.
For a claimed move require both old and new parent-and-line identities and explicit
source linkage; equal line IDs across parents or similar values are not movement proof.

Supported read path: Stocktake/SearchStocktakes headers and
Stocktake/GetStocktakeDetailByStocktakeId with exact stocktakeId/start/limit.
The retained latest run already supplies 88 pages; do not request another daily full
refresh as a substitute. Acceptance requires vendor/authorized source audit authority
for each withdrawal/move, complete native population and page termination, reconciled
field changes and unrelated-member controls. Receipt order is not vendor revision order.
No current recovery endpoint overrides these membership holds.

## Lightspeed

For L1–L7 use the exact hashes/raw pairs in the
[identifier register](../ingestion-incidents-2026-12-04/identifiers.md) and the fresh
[literal occurrence differences](lightspeed-comparison.json). Obtain source export
configuration/report version, site 96181 confirmation, timezone, selected dimensions,
measures, filters, joins, and native identity definition. Request approved merchandise
line-grain exports for 26 October–1 November 2026, preserving each file's original
scope: L1 26–27 Oct; L2 27–28; L3 28–29; L4 29–31; L5 30 Oct–1 Nov;
L6 31 Oct–1 Nov; L7 28 Oct. These dates are observed values, not proof of requested bounds.

Acceptance requires explicit meaning of shortened L7 headers and exclusion of unsafe
payment joins, complete terminal/export population, identities/date/quantity/inclusive
amount/tax controls and every differing occurrence explained against current/history.
The 46 mismatches cover 23 references and are enumerated with source/current values.
Do not deduplicate or aggregate payment-joined rows into recoverable financial totals.
For receipt qualifications separately request verified native line-to-receipt mapping
for 1–7 December 2026 at site 96181 (11,510 qualified sale lines), with source scope and
termination. Later metadata-qualified runs remain qualified too; use accounting.json
for their exact IDs. Matching financial fields cannot clear receipt qualifications.

## CTB legacy mixed runs and 19 empty captures

The [request register](source-requests.json) lists 65 mixed runs, including the 19 empty captures, with exact timestamps,
original watermarks, typed failure scopes and per-dataset retained counts. For each
failed dataset request original endpoint/parameters, business-date/parent range,
start/limit/cursor, advertised totals and terminal page evidence. Null watermarks remain
unknown. Source capture time is not the business window.

For the 19 empty runs below request source-side request/delivery logs and any vendor
retained original response/export. Ask the provider to state retention duration and
whether that historical response can be reacquired verbatim, historically reconstructed,
or only observed afresh. Accept a historical recovery claim only with original-scope,
identity/field and population proof; otherwise record historical unavailability and
separately qualify a new observation. No retained capture can be invented.

## SFTP wrappers

For each of the 16 ctb-sftp entries in the request register request server delivery ID,
file/path/digest, poll ID, acknowledgement/rename outcome, child ingestion run/raw IDs
and the durable correlation record. All currently have zero direct raw bytes and no
durable child-attempt links. Acceptance requires trustworthy delivery/child/ack linkage;
timestamp proximity or fetched_count=1 cannot assign a child. Use retained SFTP server
logs or provider delivery records, without exporting credentials or unrelated files.

## Interrupted sources

- CTB detail run `26cc8653-1467-4b44-bdb0-05b7aca73b0a`, 12 October: raw
  `adeaca1b-62eb-459b-b761-37eac4621bda`. Request original parent IDs, header dates,
  start/limit pages, advertised total, terminal page and field/publication lineage.
  This is stocktake detail, not July sale-detail recovery.
- OpenTable run `6dc5313a-3119-4c24-adf6-37ee6b9aa187`, 13 October: 140 reservation
  pages, input FULL, no terminal watermark. Request original restaurant/window/split
  bounds, offsets/cursors, source counts and terminal evidence, reservation native
  IDs/revisions, and separate guest/review/menu coverage. 12,262 provenance-linked
  current reservations prove partial publication only. Normal owner-assisted
  GuestCenter access is supported; a new Recent/upcoming sync does not reconstruct
  this old FULL run. No new source sync is authorized by this request.
- Tanda run `03ee2740-99cf-4fe0-9068-ce826c6bb512`, 1 December: exact 44 page IDs in
  the register, grouped as locations 1/departments 1/users 1/schedules 10/leave 1/
  timesheets 30. Request original date/location scope, native shift/schedule/team IDs,
  revisions, pagination termination and publication membership. Require genuine
  capture-start ordering evidence; do not manufacture V128 receipts or generations
  for legacy pages. Configured GET capture is supported but disabled scheduling and
  publication holds remain. Compare a future bounded capture separately against all
  430 roster/220 worked facts, preserving unknown hours/costs.

## External reporting

Request actual issued workbook/PDF/export versions, period, generation/distribution
time, definition/calculation version if known, original totals and qualifications for
reports touching affected populations. Preserve original files and hashes. The empty
registry is not proof none were used. Owner currently cannot identify versions; keep
impact unknown. A fresh API response is not a reconstruction of an issued report.

## Exact empty-capture allowlist

| Run | Capture start (Melbourne) |
| --- | --- |
| `e7245662-4904-4538-aaaf-ba26f84be65a` | 2026-10-02T22:43:10.438771+10:00 |
| `209bff51-d1df-487c-ae2d-427e561f9925` | 2026-10-02T22:43:38.48796+10:00 |
| `b0eeea9d-80d7-4653-a379-7f642ba42db7` | 2026-10-02T22:46:14.106324+10:00 |
| `847b662a-ccdb-42ab-acbf-8704834b8e7e` | 2026-10-02T23:42:05.115391+10:00 |
| `2c15d5f8-4537-44ab-a5fc-8d529878a700` | 2026-10-02T23:51:14.684157+10:00 |
| `89468f6b-d8a2-4e66-b548-ba9338716d11` | 2026-10-02T23:51:18.515001+10:00 |
| `8973e6bf-e669-4d31-a7d8-a074364cfc16` | 2026-10-02T23:54:42.343685+10:00 |
| `4134cb39-e876-48eb-aa2d-0d4f05e1b883` | 2026-10-02T23:55:04.148587+10:00 |
| `8b477773-bd6f-4e4e-b2d7-f461ba279f32` | 2026-10-02T23:55:17.753983+10:00 |
| `87e4a4f7-6530-43bd-beed-7bb0daef6243` | 2026-10-02T23:55:36.985442+10:00 |
| `0307cb54-d2b1-4337-9bff-dff789339737` | 2026-10-03T00:17:13.834882+10:00 |
| `c4ba38bb-4cf7-4e83-b461-d6f674f59d25` | 2026-10-03T00:25:57.541733+10:00 |
| `607f4a2e-42ae-4526-926d-bfbfb3439c31` | 2026-10-03T00:26:15.193661+10:00 |
| `35599c29-20d1-4172-bf35-4cec4275da0b` | 2026-10-03T00:26:49.835399+10:00 |
| `167142e5-c7d0-4bbc-ac69-0502dea9ba69` | 2026-10-03T00:27:17.342811+10:00 |
| `45a35389-6f88-41a5-b943-cca0caad33dd` | 2026-10-06T12:06:52.882229+11:00 |
| `a6fd8fae-e038-4006-a705-a8436cbbcaf9` | 2026-10-14T04:00:00.213233+11:00 |
| `fdb2830f-1deb-40d8-853e-6822539764c5` | 2026-10-23T04:00:00.024974+11:00 |
| `1d689457-bff4-4b9d-853e-0fe594dfa3c7` | 2026-10-30T04:00:00.032535+11:00 |
