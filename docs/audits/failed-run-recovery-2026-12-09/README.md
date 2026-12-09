# Failed-run recovery continuation — 9 December 2026

Recovery is incomplete. No production replay, source refresh, incident resolution,
account modification, push, merge, deployment or production-stack operation was
performed. The owner executed read-only application previews for the revenue capture and all
29 latest held stocktakes. No credential or
real environment file was read. Production audit sessions enforced both
`default_transaction_read_only=on` and transaction read-only, repeatable-read,
30-second statement, one-second lock and 15-second idle-transaction timeouts through
[the existing audit helper](../../../ops/audits/historical-coverage/audit.py).

## Inventory and runtime changes

Git fetch/status/log/PR inspection confirmed clean `codex/failed-run-recovery` at
`d1cc3789`, main `3f1aa8e5`, and no fetched remote branch containing the recovery
commit. The latest stored runtime observation identifies clean `3f1aa8e5`, observed
8 December at 13:43 AEDT. This is stored runtime evidence, not a new binary attestation.
The discovery implementation is not established as deployed.

The [refresh](refresh.json) at 9 December 13:10:59 AEDT contains 1,542 failed/partial
runs and zero RUNNING runs. All 1,538 entries in the earlier inventory have identical
status, raw count and resolution reference. Four additions: CTB revenue run
`9d8dcdfa-71b9-4f53-a1a4-2dcf442b06fc` and three Lightspeed metadata qualification
runs. They add 393 raw records. The [trace](trace.json) at 13:12:41 AEDT verifies
59,634 retained records / 1,008,658,678 bytes: zero missing payloads, byte-length
mismatches or SHA-256 mismatches. Integrity does not establish source completeness.

## Every-run accounting

[accounting.json](accounting.json) includes each run UUID exactly once, original
inventory membership, raw groups, failure types, recorded processing stages,
canonical lineage counts, outcome, blocker and invoice proof where applicable.
It includes all 35 zero-raw runs (19 revenue failures and 16 wrappers). These outcomes
are investigation classifications, not mutations of historical run status.

| Outcome | Runs | Meaning |
| --- | ---: | --- |
| Already processed | 806 | Exact later processing proof and checked current invoice-field parity |
| Intentionally held | 512 | 498 invoice attempts with an unidentified occurrence; 14 rejected Lightspeed attempts |
| Qualified | 140 | Receipt/metadata limitations; not evidence of failed financial import |
| Blocked | 84 | 65 mixed CTB runs, 16 wrappers, three interrupted runs |
| Newly recovered | 0 | No production apply performed |

All evidence sections have their own collection times; they are not one atomic
cross-layer snapshot. Zero provenance-linked rows do not establish zero logical
coverage: identical later observations can preserve earlier raw lineage.

## Business-data checks

### Invoices

The [current application proof](proof.sql), bounded to the previously identified
successful run `1fd5c256-beee-4419-bfcf-f7c71f2aabcb`, matches all 806 C1 attempts
again ([results](proof.json)). No broad cross-history join or label clearing occurred.

Run the retained verifier with `GOLDYS_FAILED_DELIVERY_CORPUS` set to the private
corpus directory, through the normal guarded read-only database access. It prints
aggregate JSON only. The [read-only verifier](verify-invoices.py) produces the
[Invoice parity](invoice-parity.json) result. It independently reads the two retained CSV files
with Python CSV/decimal handling and compares their accepted source fields against
current canonical rows. Identity uses the documented supplier-code or normalized
supplier-name fallback plus invoice number. The fallback remains unverified source
identity, not evidence of supplier-code completeness. No alias or identity was invented.

- C1: 40 unique current headers, no missing or differing checked headers. Inclusive
  total $27,415.02; source header ex-tax total $26,038.37. All 175 lines match as a
  multiset, with no missing, differing or extra occurrences; line ex-tax total
  $26,958.49. Header and line totals are distinct source measures and were not forced
  to agree.
- C2: accepted sibling header inclusive total $646.78 and three lines/$587.99 ex-tax
  match. The unidentified six-line occurrence is excluded from accepted expectations
  and remains held. Delivery `e96a3d9d-df7f-419a-a151-3f726f9d77f8` remains HELD,
  version 1, zero attempts/retries.
- Header comparison checks invoice/due dates, total, ex-tax, GST and freight. Line
  multiset comparison checks parent, normalized description, stock code, quantity,
  unit cost, line total and invoice date. It does not certify every PDF/enrichment
  field, enduring native line identity, complete bitemporal history or upstream
  invoice population. Original raw hashes are bound in the result.
- The [projection check](projections.json) finds no missing, extra or differing
  purchase projections across 225 dates, using current canonical line totals and
  current purchase overrides. Wastage and stock-on-hand remain missing in this
  projection as designed. Invoice source observations are also available through the
  explicitly qualified canonical-direct query contract; they are not silently
  promoted into reconciled metrics.

### CTB mixed runs and inventory

The 65 CTB revenue runs contain multiple datasets, not simply revenue reports.
Nineteen have no retained bytes. The other 46 have per-fetcher raw groups and
canonical lineage in the accounting. Five modern revenue captures are PUBLISHED;
no retryable revenue failure was identified. Latest capture has 496 observations
across three pages, aggregated to 248 dates; all current CTB canonical dates and
rounded total/GST/net fields match that capture's durable rows, with no extras.
This comparison does not reparse all original raw revenue pages or prove legacy
capture membership. Resolved daily-sales values match their selected canonical
source on all 2,001 resolved dates; selection rule correctness and completeness
of absent source dates remain separate checks.

Latest mixed run has 29 HELD COUNT parents/88 pages, seven PUBLISHED COUNT parents
and 60 PUBLISHED WASTE parents. Earlier 87-page controls must not be reused as a
current apply manifest. Across the five modern runs there are 145 repeated held
parent observations, not 145 distinct missing stocktakes. Membership/withdrawal
authority remains missing. The owner first previewed parent 16 (457 members, HTTP 200, HELD/not retryable),
then ran the exact sequential preview allowlist for all 29 latest held captures.
All 29 completed with HELD/not retryable, reconstructing 13,738 members across the
88 detail pages. See the [initial output](owner-previews.json) and
[complete owner-reported results](owner-stocktake-previews.json). These exercise the
live retained-byte parsers, ordered page/count checks and manifest reconstruction.
They do not independently compare every source field to the prior accepted state
or establish withdrawal authority.

### Lightspeed

Seven rejected payloads still represent 14 historical runs and retain the grain/
schema holds. The nine-payload regression corpus includes all seven. A global
bidirectional canonical-to-resolved sale-line check finds zero missing/orphan rows,
zero differing identity/raw provenance/date/quantity/amount fields and zero duplicate
current logical identities. This does not prove those rejected source populations
are fully represented elsewhere. Native-source export definitions and complete
identity/amount comparisons are still needed.

All 11,510 sale lines for 1–7 December still lack receipt numbers. No pending dated
sale/payment/deleted-sale or receipt projection generation was observed. Receipt
qualifications remain valid; projection freshness does not clear them.

### Wrappers and interrupted runs

All 16 SFTP wrappers have zero direct raw records and zero durable child-attempt
links. Their fetched count is one and persisted count zero. Do not assign a nearby
invoice run as a child from timestamps. Historical source delivery/acknowledgement
logs or another trustworthy correlation are required.

The interrupted CTB detail run retains one stocktake page and has no directly linked
canonical versions. It lacks complete parent/page proof. Tanda retains 44 raw pages
and has no directly linked canonical versions; no modern capture receipts exist.
Current labour remains 430 roster/220 worked facts last recorded 2 December, with
scheduling disabled. Neither fact freshness nor later unchanged observations proves
recovery of the interrupted population.

The interrupted OpenTable run retains 140 reservation pages and has 12,262 current
canonical reservations directly linked to them. This proves partial publication,
not completed pagination or full guest/review/menu capture. Original window,
termination and source totals remain required; later successful runs do not prove
that original historical population complete.

The [interrupted-source projection check](interrupted-projections.json) finds no
missing/orphan/differing current reservation buckets (1,487) or labour buckets (169).
It uses documented Melbourne/15:00 reservation grouping and current overrides,
and propagates missing labour amounts instead of treating them as zero.
[SQL](interrupted-projections.sql) records the exact comparison. Current projection
parity does not certify interrupted source population completeness.

### Reporting impact

The retained weekly-report registry still contains zero snapshots and zero issues.
External exports/distributions remain unknown. No claim of absent report impact is
made. Current projection checks do not verify every semantic response, dashboard,
permission context or historical report. The owner session's successful preview
requests establish access for these routes only.

## Access and recovery paths

Unauthenticated `/api/me` returned 401. A laptop command login returned 403; its
cause was not diagnosed and no credential was supplied to the agent. Normal browser
sign-in succeeded. The owner ran read-only previews: latest revenue PUBLISHED / not retryable, and
all 29 latest held stocktakes HELD / not retryable. The agent has no direct
authenticated session, and no session token was shared.

Existing [revenue](../../operations/ctb-revenue-capture-recovery.md),
[inventory](../../operations/ctb-inventory-capture-recovery.md) and
[detail](../../operations/ctb-product-detail-recovery.md) operators remain the recovery
paths. The inspected revenue is already present; the stocktake guard rejects apply.
Neither requires a speculative replay. Missing-byte runs cannot be replayed.
An ordinary full CTB run can acquire a new observation but cannot reconstruct a
historical response that CTB no longer retains. The daily CTB run already acquired
new data on 9 December; no redundant source pull was initiated.

## Remaining blockers and exact evidence/access needed

1. Invoice C2: source-supported supplier-qualified number/date, outlet/document
   context and exact six-line correspondence. Preserve the accepted sibling and
   original bytes; corrected evidence is a new observation, not identical-byte closure.
2. Stocktakes: source correction/withdrawal authority for each missing/moved native
   member, full field/date checks for all 29 latest held parents/88 pages, and exact
   controls for changes to quantities/costs/value. All 29 live previews reconstruct
   their retained manifests, but the prior missing-member/$507 finding was not
   recomputed here. Successful previews cannot authorize removal.
3. Lightspeed: approved report definitions/grain, site/timezone, native line
   identities, complete source population and financial totals for the seven rejected
   payloads; independent receipt-to-line evidence for metadata qualifications.
4. CTB historical mixed/empty runs: original requested dataset/date/parent bounds,
   source retention and complete page/termination evidence. Missing historical bytes
   require a supported retained vendor export or bounded fresh acquisition with its
   historical limitations explicitly stated. No generic replay can supply this.
5. SFTP wrappers: trustworthy historical parent/delivery/child correlation and source
   acknowledgement logs; current attempt tables contain no links for these 16 runs.
6. CTB detail/OpenTable/Tanda interruptions: original full population and page/window
   termination evidence. Tanda also needs native identity/revision and capture-start
   ordering proof; keep legacy and publication holds. OpenTable reacquisition requires
   the normal owner-assisted source login/challenge and explicit bounded scope.
7. Reporting: exact dates/versions of distributed external reports and exports for
   impact comparison. Zero registered reports is not evidence that none were used.
8. Operational execution: owner-assisted authenticated execution remains available;
   the agent cannot act directly in that session. Any new deployment requires the
   explicit Git/deployment approvals in AGENTS.md. No eligible new apply with complete
   evidence has been established by this continuation.

## Validation

The [new manifest](rehearsal-manifest.json) adds independently measured accepted
header and line amounts. The strengthened opt-in rehearsal passed all nine retained
payloads through two guarded attempts in PostgreSQL 16. It compares complete
canonical business-row snapshots after replay, in addition to version counts and
amounts ([result](rehearsal-results.json)). Original December 8 manifests/results
are preserved. No extra source populations were added to that nine-payload corpus;
CTB mixed captures, wrappers and interrupted source populations lack equivalent
rehearsal coverage here.

Documentation checks passed (1,193 local links, 19 source hashes, 217 requirement
dispositions, 19 skills and 32 installed hashes). Full
`./gradlew test spotlessCheck --max-workers=1` passed in 13m 35s: 507 suites,
2,740 tests, zero failures/errors, nine skipped (2,731 passed). See
[validation](backend-validation.json). The opt-in retained-payload test ran separately
and passed; it is skipped in the ordinary full run. Comment-policy checks and
`git diff --check` passed. No concurrent Gradle tests ran in this build directory.
A fresh-context independent code reviewer approved the test, accounting and report,
with an optional request to retain the invoice parity verifier, now included. The
reviewer did not access production, parse private payloads or execute tests.
No frontend changes or frontend checks. No production business defect requiring a
safe new apply was established; test assertions were strengthened, guards preserved.
