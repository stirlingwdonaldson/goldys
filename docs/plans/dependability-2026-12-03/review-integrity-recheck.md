# Independent integrity recheck

3 December 2026, uncommitted candidate on main `40a301ba`. Fresh Sol reviewer `review_integrity` inspected actual CTB revenue capture/publication and receipt projection queue code.

The initial blocking CTB finding was implicit withdrawal when a later complete advertised capture omitted some previously published native revenue members. The implementation now holds the entire capture on missing or moved prior members before any daily publication. Empty-after-existing also holds; no upstream deletion semantics are invented. Added regressions cover partial loss, moved dates and distinct historical replay.

Reviewer rechecked those changes and found no further blocking findings in CTB or receipt projection retry. Startup reconstruction and durable generation tests were inspected; actual execution is separately recorded. This is not source population verification or a whole-service restart proof.

## Database crash test review

The same independent reviewer inspected the final crash test, retained XML and command log. No blocking findings for the bounded database-process-crash claim. The test targets its own fresh Testcontainers ID, explicitly asserts PostgreSQL16 durability settings, proves committed raw/history/receipt/pending-state equality, rolls back interrupted uncommitted publication, retries and rebuilds the selected semantic sales result. PostgreSQL interruption logs distinguish crash recovery from graceful restart.

One synthetic database crash on retained storage does not certify application JVM crash recovery, host/power/storage loss, full-service restore, production settings or general zero-loss coverage. Reviewer ran no tests.
