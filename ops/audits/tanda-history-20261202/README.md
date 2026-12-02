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

No source pull, historical synchronize, startup change, production operation or schema migration is part of this slice. The planner and existing connector tests passed in the coordinated focused run; final full-suite results are recorded in the programme handoff.
