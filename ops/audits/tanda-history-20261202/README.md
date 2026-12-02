# Explicit Tanda history request planning

`TandaCapturePlan.historical(from,to)` builds an immutable request list for an explicit inclusive 1–366-calendar-day window. It has no client, token, ledger, canonical dependency, fetch method, endpoint or apply operation. A plan is neither approval to retrieve source data nor evidence of first use, successful capture or payroll completeness.

The regular connector reuses the same request generation and retains its existing order, inactive-user/wage flags, seven-calendar-day schedule windows, leave scope, daily repeated pay-period requests and fourteen-day roster/leave padding. The explicit historical plan has no future padding. Pagination remains owned by the existing connector capture routine; the request record states whether that routine must page. Original raw-first behavior and validation are unchanged.

Source evidence: existing real-account Tanda contract and sanitised mapper fixtures already validate these endpoint types and paging; retained request refs prove attempted timesheet dates from 28 October, not account inception. Missing endpoint costs remain withheld, source zero wages remain qualified and oncost-inclusive fields do not establish full employment cost. This code does not add a payroll parser or assign operating departments.

## Historical publication remains blocked

`CanonicalLabourEntryService.recordAt` currently supersedes different facts without comparing retained raw capture or source update ordering. `synchronize` supersedes absent current source facts inside the supplied date window. Its scan and absent-row closure do not acquire a source/window lock. The mapper uses `updated_at` to deduplicate only within the captured page list; `LabourInput` does not retain that revision timestamp. Ordinary source-run exclusion does not make historical replay safe.

Consequently, do not feed retained or separately captured historical plans into `synchronize`. A later implementation needs a canonical capture/receipt contract, source revision and stale/overlap protection, durable complete-window membership and tests for moved/absent observations. These changes require domain and migration recipe review before schema work. Failed or partial captures must never withdraw a prior complete window.

The mapper also resolves native team IDs to names and `LabourInput` stores only the name in `department`. Durable native identity/effective mapping is required before approved separate operating-department assignments can be applied. No assignments are inferred; unallocated must remain explicit. Wages and missing-endpoint guards continue unchanged.

## Verification scope

New planner tests cover exact regular requests and flags, immutable results, invalid bounds and every supported length across leap-day, Melbourne DST and year-boundary dates. Schedule windows cover every requested calendar date once with at most seven days each; timesheet requests cover every explicit date once while their returned pay-period envelopes must still be deduplicated by the existing mapper. Existing connector tests cover raw-first failure, paging and publication validation.

No source pull, production historical synchronize, startup change, production operation or schema migration is part of this slice. The planner and existing connector tests passed in the coordinated focused run; final full-suite results are recorded in the programme handoff.

## Isolated stale-window characterization

`TandaStaleWindowCharacterizationIntegrationTest` is a PostgreSQL 16/Testcontainers
rehearsal using the existing sanitized `fixtures/tanda/workforce.json`, actual
`TandaLabourMapper` and `CanonicalLabourIngest.synchronize` facade. All source
schedulers, SFTP and historical replay/backfill runners are disabled in its context.
It writes fixture-derived payload bytes with matching SHA-256/length and distinct
older/newer capture timestamps into the isolated raw ledger before mapping.

The first case publishes a newer capture with a changed worked cost and later
`updated_at`, then submits the older capture. It characterizes the current
limitation: the older observation replaces the newer canonical cost and provenance,
while the superseded newer version remains in history. The second case publishes a
newer complete window containing a worked shift, then submits an older successful
window whose repeated pay-period envelopes all omit that shift. The current service
withdraws the newer fact. Neither case manipulates canonical `recorded_at` or
`superseded_at`; later submission uses normal system-time ordering. Source revision
and capture ordering are absent from the `LabourInput` publication contract.

**HOLD historical publication.** Both characterization tests passed in the coordinator's PostgreSQL 16 run. They record unsafe current behavior, not certify it as acceptable. This bounded serial
rehearsal does not implement revision guards, complete-window receipts, source/window
locking, concurrent overlap protection, or payroll reconciliation. The fixture
changes are controlled stale-input scenarios, not claims about a captured historical
source event. No source retrieval, production operation or schema change is included.
The 52-second focused run also passed twelve Lightspeed recovery tests and 48 architecture checks. The complete backend gate is recorded separately in the programme handoff.
