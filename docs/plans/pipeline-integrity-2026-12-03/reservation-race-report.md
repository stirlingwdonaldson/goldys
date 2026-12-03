# Reservation projection test race

Scope: root requested direct edits only in `/home/stiring/.codex/worktrees/pipeline-integrity/goldys`, no commit/push. Two test files changed; production flusher and scheduler are unchanged.

## Cause established by inspection

`ReservationProjectionListener.flushPendingDates` is scheduled every two seconds, while `CanonicalReservationIntegrationTest.rescheduledBookingInvalidatesBothFormerAndReplacementDates` also calls it manually and immediately queries SQL. `DebouncedProjectionFlusher` transfers a date from pending to inFlight before invoking the transactional projector. A concurrent manual flush skips the owned date and returns without awaiting the scheduler's transaction. Count zero is therefore a permitted transient state after the manual flush returns. The reported remote failure at the first count-one assertion is consistent with this interleaving; no lost-work defect was established in the implementation.

A committed correction during an in-flight recomputation enqueues the same date again; inFlight ownership preserves that pending observation until a subsequent flush. Blocking all flushes or allowing duplicate same-date recomputation would change this intended deferred contract merely to accommodate an immediate test assertion.

## Changes

- Reservation integration assertions now use the existing Awaitility dependency, bounded at ten seconds, invoking the manual flush and asserting the observable SQL state after eventual completion. After a date correction, old-date removal and replacement-date presence are asserted together.
- Added deterministic latch-based two-thread flusher test: scheduler callback acquires a date and remains blocked; the main thread enqueues a correction and flushes; no second callback executes and the original remains inFlight; releasing the scheduler preserves the pending correction; the next flush executes it once and leaves an idle queue. No sleeps or production behavior changes.

## Verification

Passed: `./gradlew --no-configuration-cache spotlessApply test --tests '*CanonicalReservationIntegrationTest' --tests '*DebouncedProjectionFlusherTest' spotlessCheck`: BUILD SUCCESSFUL in 37s; PostgreSQL reservation integration and deterministic concurrency tests passed. Exact suite counts are in root handoff. No active test session remains. Root reported its prior full backend gate had completed successfully before author started this focused run. No overlapping backend suite was started by the author.

Independent review and any commit/push remain root-owned. No production/environment/source access, no frontend or documentation changes, no operational acceptance claim.
