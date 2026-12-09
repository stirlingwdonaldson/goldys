# Failed-run recovery: evidence follow-up, 9 December 2026

Recovery remains incomplete. This continuation adds exact retained stocktake and
Lightspeed comparisons and a [faulty-record review proposal](faulty-record-review.md).
It does not apply recovery, resolve incidents, refresh sources or deploy software.
The owner did not identify the held invoice and requested that it be flagged in a
report for a separate UI review area. Identity therefore remains unknown.

## Inventory and controls

[Every-run accounting](accounting.json) retains 806 already processed, 512 held,
140 qualified and 84 blocked runs; **zero newly recovered**. At 13:34:31 AEDT all
1,542 failed/partial entries matched the [earlier snapshot](../failed-run-recovery-2026-12-09/refresh.json)
in every recorded inventory field. Failure/stage/raw-group evidence also matched.
The new latest SFTP poll `884f2d1e-5cf0-4cc8-8224-bfc549351177`, 13:30 AEDT,
was NO_NEW_DATA, fetched one/persisted zero. No running jobs were observed.
The [delta and controls](inventory-delta.json) retain collection times. Canonical
lineage counts in accounting remain explicitly the previous collection, not a fresh
history audit. These separate snapshots are not an atomic cross-layer observation.

Fresh byte verification again passed all 59,634 retained records / 1,008,658,678 bytes.
The exact bounded later-processing proof again matched 806 invoice attempts.
[Invoice parity](invoice-parity.json) again matched C1's 40 headers/175 lines and C2's
accepted one header/three lines. [Purchases/revenue projections](projections.json),
[reservation/labour projections](interrupted-projections.json) and the bidirectional
sale-line controls remain equal within their documented fields. This does not prove
source completeness, every enrichment, full history or issued-report correctness.

Git refresh confirmed main `3f1aa8e5`; prior local commits are `d1cc3789` and
`92a005cc`. Latest stored runtime metadata still names `3f1aa8e5`, observed 8 December
13:43 AEDT. No fresh binary attestation was performed. Local discovery endpoints are
not claimed deployed. No connected authenticated browser tool is available in this
session; normal owner browser sign-in remains the supported path.

## All 29 latest held stocktakes

The [comparison](stock-comparison.json), [SQL](stock-comparison.sql) and
[reproducible collector](stock-comparison.py) bind the exact 29 captures in run
`9d8dcdfa-71b9-4f53-a1a4-2dcf442b06fc`. They inspect authoritative retained bytes
inside the read-only session; raw payloads and names are not exported.

| Classification | Native parent/line members |
| --- | ---: |
| Unchanged checked fields at storage precision | 13,537 |
| Changed checked fields | 94 |
| Added observations | 107 |
| Missing prior accepted members | 696 |

The 88 pages contain 13,801 occurrences / 13,738 distinct parent-scoped members.
All 63 repeated identities have identical original JSON entry text. All page hashes
and lengths match. All 29 source header dates match accepted dates; no prior member
has a date differing from its accepted header. Prior membership totals 14,327.
Page ordinals, advertised totals, occurrences and all differences are retained.

Comparison checks quantity, cost and value at numeric(14,4), stock/recipe IDs, stock
code, unit, supplier, area and normalized product name; raw decimal values remain
visible in differing numeric controls. Header source/accepted values are recorded
separately. It is an independent SQL comparison, not a new Java parser or recovery-write
rehearsal. Unmapped fields, complete history and source revision authority remain outside
this proof. Prior owner previews separately exercised Java reconstruction.

[Per-parent missing-value controls](stock-parent-controls.json) replace a misleading
cross-stocktake balance. The previously quoted $507 is a sum of missing historical
observations across dated stocktakes, **not current inventory loss or a report adjustment**.
No aggregation of separate stocktakes is proposed. Changed rows are observations,
not established corrections. IDs are parent-scoped: a same-number row in another
parent does not prove movement. No authoritative movements are established. Request
explicit old/new parent-and-line links for claimed moves; preserve missing and added
members separately until then. All these captures remain HELD/nonretryable.

## Seven rejected Lightspeed payloads

[Occurrence comparisons](lightspeed-comparison.json) bind all seven original hashes.
The [collector](lightspeed-comparison.py) independently compares each CSV occurrence's
literal receipt-line reference, closed date, quantity, inclusive amount and tax with
current and historical canonical records. It does not sum unsafe payment joins.
All references have one current canonical row; none lack history.

46 occurrences across 23 distinct references differ in quantity, inclusive amount
and tax. They occur in L1 (6), L2 (6), L3 (17), L4 (17); L5, L6 and L7 match the
checked fields. Exact source/current values and canonical version/raw IDs are included.
The comparison uses exact decimal values, not storage-rounded equality; it is diagnostic
correspondence, not acceptance of either rejected schema. Shortened L7 column labels
remain unverified. Matching reference/fields cannot establish site, report grain,
complete population, correction authority or receipt coverage. Guards remain intact.

## Source evidence and access

The [request register](source-requests.json) gives all 84 blocked run IDs, capture times,
original input/output watermarks, typed failure scopes and retained dataset counts.
Interrupted populations also retain exact raw UUIDs/hashes and source references.
Legacy mixed-run dataset metadata is summarized with a digest, not committed as a
24 MB duplicate raw register. No original request window is invented from capture time.
[Exact requests](source-evidence-requests.md) define required evidence and acceptance.

Supported source paths remain CTB AJAX/SFTP, Lightspeed approved scheduled-report
exports, OpenTable owner-assisted GuestCenter and Tanda configured GET capture.
The repository provides no verified vendor historical-retention guarantee. No source
account access or vendor communication was attempted. Fresh capture cannot reproduce
an unavailable historical response. The 19 empty CTB runs, 16 uncorrelated wrappers
and interrupted original populations remain unprovable from retained evidence alone.

## Reporting, defects and delivery

The report registry remains empty; external report versions/distributions are unknown.
[Owner read checks](owner-read-check.js) exercise bounded semantic/API/report paths
using normal same-origin sign-in and output only selected financial/qualification
fields. The weekly request uses Monday 30 November–Sunday 6 December; the inventory and
actual-observation requests use 1–7 December. Compare each against its own period,
never against the other request’s totals. They have not been executed in this continuation. HTTP success alone would
not establish report correctness. Compare returned values and missingness to these
controls; retain any actually distributed export/version for impact analysis.

No demonstrated new application defect with an evidence-supported correction was
established. Holds are legitimate; missing historical request/correlation evidence is
an evidence gap. No production apply manifest is eligible. No new source population
has sufficient independently verified write expectations to extend the recovery-write
corpus here; the prior nine-payload PostgreSQL 16 rehearsal remains the recorded coverage.
The new stock/LS audits do not replace that regression test.

See [release proposal](release-proposal.md) for publishing the existing local capability
and this evidence. Push, merge and deployment each require explicit approval; no PR,
CI or deployment result is claimed. No incident labels were cleared.

## Validation

Run `python3 ops/agents/check.py`, the local comment-policy check and
`python3 docs/audits/failed-run-recovery-followup-2026-12-09/check-evidence.py`.
The latter checks evidence completeness, accounting, stock identity/page/duplicate
controls and LS occurrence partitions; it does not contact production.
Collectors require a new output filename, explicit container and (for Lightspeed)
private corpus path. They use the existing enforced read-only helper with bounded
timeouts. Failed query attempts produced no evidence; slow correlated queries were
replaced with bounded comparisons without raising the timeout.

Application code is unchanged. Backend/frontend suites were not rerun; the prior full
backend and nine-payload results remain dated evidence, not new passes. Fresh-context
independent review and observed checks are recorded in [validation](review-and-validation.md). Raw source completeness, authenticated
report execution, external reports, historical binary provenance and recovery-write
coverage beyond nine payloads remain unchecked and material limitations.
