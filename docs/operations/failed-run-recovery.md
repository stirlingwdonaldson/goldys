# Failed-run recovery

Recovery uses the existing incident-resolution and source-specific recovery services.
Successful processing, canonical/resolved parity and source completeness are separate checks.

## Run notes, 11 December 2026

Holds and qualifications no longer fail runs ([decision](../decisions/2026-12-11-run-notes.md)).
V142 marks those historical rows as notes and completes the runs whose only problems were
notes. A production dry run (read-only, 11 December) found 719 such runs: 510 invoice
holds, 16 SFTP wrapper polls, 143 Lightspeed qualification runs and 5 stocktake holds.
The remaining 892 FAILED/PARTIAL runs keep their status: 794 pre-classification invoice
attempts (5–13 November) that the incident-resolution proof can close, 61 CTB daily pulls,
14 rejected Lightspeed reports, 2 payment imports stopped by the 10 December register
rename, 2 interrupted runs and 1 detail backfill. Recover the payment imports with the
bounded payment retry for raw `3a15367c-f116-4f5a-a1bd-c8af272db54d`.

## Evidence follow-up, 9 December 2026

The [later evidence packet](../audits/failed-run-recovery-followup-2026-12-09/README.md)
adds all-29 stocktake field/member comparisons, seven Lightspeed occurrence comparisons,
exact source requests and the owner-requested faulty-record review UI proposal.
No recovery was applied; earlier evidence remains separate.

## Continuation, 9 December 2026

The [current accounting](../audits/failed-run-recovery-2026-12-09/README.md) covers
1,542 failed/partial runs, including every original run. It separates checked
invoice parity, qualifications, holds and blockers; no new production recovery
was performed. Use its expanded rehearsal manifest for the current test.

## Investigation, 8 December 2026

An enforced read-only production snapshot at 05:31 UTC found 1,538 failed/partial
runs across CTB, Lightspeed, OpenTable and Tanda. This includes repeated deliveries,
wrapper/companion runs and coverage qualifications, not 1,538 missing datasets.
The [complete metadata register](../audits/recent-data-runs-2026-12-08/failed-run-inventory.json)
contains every run ID and its retained raw count. Executing the application's paged
inventory SQL returned all 1,538 unique IDs in 16 pages, totalling 59,241 raw records.
There were zero pre-cutoff RUNNING runs. This validates the query, not live HTTP
binding or a frozen cross-request snapshot.

Bounded read-only checks also verified all 59,241 retained records (974,884,411
bytes): zero missing payloads, zero recorded-length mismatches, zero missing hashes
and zero SHA-256 mismatches against the actual bytes. This establishes retained-byte
integrity, not upstream completeness or correctness of published business facts.

- 1,304 invoice attempts contain two distinct payloads. One payload accounts for
  806 attempts and has a later identical-digest successful run with PARSED and
  CANONICALIZED success. This is a recovery-proof candidate, not yet verified
  canonical parity or an incident resolution.
- The other 498 invoice attempts retain the unresolved identity/revision evidence.
- 14 Lightspeed parse failures contain seven distinct payloads; retained-byte
  validation passed, while current-fact financial comparison remains incomplete.
- 19 CTB revenue failures have no retained payload; replay cannot recover bytes
  that were never acquired. Sixteen SFTP wrapper partials also have no direct raw
  payload and require child-delivery accounting.
- 116 held inventory captures are repeated observations of membership holds.
  Four revenue captures are PUBLISHED. No Tanda capture receipts were found.

At 05:39 UTC, the application’s exact-byte/stage proof was evaluated read-only
against the registered recovery run. All 806 original invoice attempts matched.
The per-run discovery query returned its one candidate in 0.36 seconds; the bounded
806-run verification took 0.27 seconds. An earlier unrestricted cross-history proof
query did not complete and supplies no evidence; do not use a cross-history join as
an operator. These timings are observations, not a production-scale benchmark.

| Recorded population | Runs | Remaining action |
| --- | ---: | --- |
| Invoice payload with proven later processing | 806 | Review/apply existing exact incident-resolution endpoint; verify business facts separately |
| Invoice payload with unresolved identity | 498 | Establish source identity; preserve the accepted sibling invoice |
| Lightspeed receipt/metadata qualifications | 137 | Source receipt evidence; a qualification is not a failed financial import |
| Lightspeed rejected payloads | 14 | Seven distinct unsafe/unverified reports; no permissive replay |
| CTB revenue failures/partials | 64 | Per-dataset capture verification; 19 runs retained no bytes |
| CTB SFTP wrapper partials | 16 | Correlate child deliveries; no independent raw payload to replay |
| Interrupted CTB detail, OpenTable and Tanda | 3 | Original population/page/identity proof |

## Application discovery

With normal owner sign-in, request `GET /api/connectors/runs?through=<UTC instant>&limit=50`.
Keep `through` fixed and pass each returned `nextAfter` as `after` until it is null.
The endpoint includes resolved failures and zero-payload runs, exposes their actual
raw counts, and never changes historical outcomes. `through` filters start times;
it is not an as-of reconstruction of mutable run state. Account for pre-cutoff
RUNNING runs separately and rescan after they terminate.

For each original run, `GET /api/connectors/runs/{runId}/recovery-candidates` returns
bounded, pageable candidates that pass the same SQL proof used by
`POST /api/connectors/runs/{runId}/resolution`. Candidates bind both raw IDs and the
recovery run ID. Reads require `connectors:READ`; explicit resolution still requires
`ingestion.incident-resolution:WRITE`, an authenticated actor and fresh transactional
proof. Discovery does not resolve anything. It does not prove current financial
parity, projections or upstream completeness.

Use the existing [inventory](ctb-inventory-capture-recovery.md),
[revenue](ctb-revenue-capture-recovery.md), [product-detail](ctb-product-detail-recovery.md)
and [delivery](processing-failure-recovery.md) paths for their eligible populations.
Neither new endpoint invokes a generic replay or bypasses any source hold.

## Retained-delivery rehearsal

`RetainedFailedDeliveryRehearsalIntegrationTest` is opt-in through
`GOLDYS_FAILED_DELIVERY_CORPUS`, a private directory containing `manifest.json`
and `<original-raw-UUID>.payload` files. Never commit the payloads. It uses a distinct
Spring test context and PostgreSQL 16 Testcontainers, never the production datasource.
Only CTB invoice CSV and Lightspeed sale-item envelope routes are supported.

The manifest is an array of entries containing `rawId`, `sha256` and `source`.
For `CTB_INVOICES`, include independently measured `invoices`, `lines`, `accepted`,
`acceptedLines` and `held` counts, plus `holdType` when holds are expected.
Also supply independently measured `acceptedHeaderIncTax`, `acceptedHeaderExTax`
and `acceptedLineExTax` decimal strings. The repeat attempt must preserve the
complete canonical business-row snapshot, including history and provenance.
For `LIGHTSPEED_SALE_ITEMS`, include the expected `failureType`.
The harness verifies hashes and bounded sizes, invokes ordinary retained invoice
processing or sale-item ingestion twice, checks expected guards and ensures the
second attempt does not create business versions. It is not a production baseline
restore or a financial reconciliation against current production facts.

Unexpected corpus-processing failures omit original messages and causes because
parser errors can contain private source cells. Failure reports identify only the
original raw UUID and exception class.

Run from `backend/` with the environment variable set:

```sh
./gradlew test --tests '*RetainedFailedDeliveryRehearsalIntegrationTest' --max-workers=1
```

The initial private corpus consists of the nine original payloads documented in the
[historical investigation](../audits/ingestion-incidents-2026-12-04/README.md).
The [hash-bound corpus manifest](../audits/recent-data-runs-2026-12-08/failed-delivery-rehearsal-manifest.json)
and [safe result summary](../audits/recent-data-runs-2026-12-08/failed-delivery-rehearsal-results.json)
record the 05:48 UTC final corpus execution: all nine original payloads passed two attempts through
the application in PostgreSQL 16. CTB C1 parsed 40 invoices/175 lines and accepted all
40 invoices and 175 lines; C2 parsed two invoices/nine lines, accepted one invoice
and three lines, and retained the six-line identity hold. The first-attempt business
version counts matched those accepted headers and lines exactly.
All seven Lightspeed payloads remained rejected by the expected grain/schema
guards. Repeat attempts created no additional invoice, invoice-line or sale-item
versions. Twelve incident integration tests also passed; Spotless passed.

Independent review approved discovery and the rehearsal after private exception
messages/causes were suppressed. The standalone full backend run completed at
06:05 UTC: `./gradlew test spotlessCheck --max-workers=1` passed in 13m 48s,
with 507 suites, 2,740 tests, zero failures/errors and nine skipped tests. The opt-in
corpus test is skipped without its environment variable; its separate successful
execution is recorded above. Documentation and comment-policy checks also passed.
An earlier full run failed while writing reports because a concurrent focused run
shared its build directory; it is not counted as a pass. The successful rerun ran
alone. No frontend code changed or frontend checks ran.

The normal live app route responded, but an authenticated owner browser session was
not available to this agent: `/api/me` returned 401. No password/token was read or
account changed. Production endpoint execution still requires normal authenticated
access; the user's recovery authorization does not manufacture a session.

No production recovery, incident resolution, source refresh or deployment has been
performed in this investigation. See the [existing recovery gates](processing-failure-recovery.md)
and [recent recovery plan](../audits/recent-data-runs-2026-12-08/recovery-plan.md).
