# Independent CI projection race review

Verdict: APPROVE. No Critical or Required finding established in the two test-only changes inspected in the integration worktree. No production code changes are present in this diff.

## Integration test

`CanonicalReservationIntegrationTest.rescheduledBookingInvalidatesBothFormerAndReplacementDates` retains its original assertions: the initial date must first contain one projected row, and after correction the former date must contain zero while the replacement contains one. Only bounded eventual observation replaces an immediate assertion after a manual flush. The ten-second timeout still fails for a missing initial/replacement projection or a persistently stale former-date row; no expected values or error outcomes were relaxed. Keeping both post-correction assertions inside the same polling block requires the two-date result together.

The timing explanation matches callers: ReservationProjectionListener runs a scheduled flush every two seconds, while DebouncedProjectionFlusher deliberately returns from a competing flush when that date is already in flight. Therefore return from the test's manual flush is not a completion barrier. Polling is appropriate for this asynchronous boundary and does not modify production execution semantics.

## Concurrency regression

`DebouncedProjectionFlusherTest.concurrentFlushReturnsWhileDateIsOwnedAndPreservesReenqueue` uses latches rather than timing sleeps to hold the first recompute. While that worker owns the date, it re-enqueues the same date and invokes a competing flush. Assertions prove no duplicate recompute began, the first remains unfinished, and the snapshot retains both pending and in-flight ownership. After explicitly releasing/joining the worker, the pending date must remain; the next flush must perform a second recompute and drain the queue. Dropping the reenqueue, overlapping its recompute, or clearing pending work on first completion would fail this test. Bounded waits and finally-release prevent ordinary assertion failures from leaving the held worker blocked indefinitely.

## Verification limits

Read both changed tests, class setup, CanonicalReservationService correction events, ReservationProjectionListener and ReservationProjector/flusher paths. No test suites run by this reviewer while author focused verification is active. Root/author own executed focused/full gates and CI observations. This confirms preservation of the existing integration test's eventual-state contract; it does not constitute broader stress testing or a fresh audit of preexisting cross-test scheduling/isolation. Production/source operations and browser checks were not performed.
