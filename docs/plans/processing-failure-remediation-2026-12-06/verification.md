# Local verification

Implementation base: `55340c6134a0bd4aa27f42d4a3f0cb4edd365a52`; task branch:
`codex/processing-failure-implementation`. Git fetch and PR inspection found no newer
main revision or competing published remediation at final preflight.
Implementation and tests are committed locally as `ce3b22cf`; documentation is recorded
in the following local commit. These results are local verification, not published CI.

## Behavior and evidence

| Contract | Local evidence |
| --- | --- |
| Held six lines remain traceable; three valid sibling lines continue | Existing sanitized CTB fixture through real importer and poller in `SftpDeliveryRecoveryIntegrationTest` |
| Unchanged permanent holds stay blocked beyond cooldown/restart | Real poller test advances seven hours and constructs a fresh recovery service; attempt count and canonical versions remain unchanged |
| Changed bytes and independent files are separate work | Same caller-path test retains old HELD delivery and processes changed and unrelated files |
| Transient work has finite persisted budget and longer backoff | Retry exhaustion/restart test, including nested two-hour hint |
| Concurrent/restarted writers cannot duplicate effects | Concurrent admission and persisted claim test; explicit retry also rejects in-flight state |
| Remote acknowledgement failure cannot reprocess canonical data | Acknowledgement-phase retry and explicit authorization test |
| Permanent hold survives failure of evidence writes | Actual poller/importer test injects qualification and failed-stage persistence errors; typed occurrence evidence produces HELD without next eligibility |
| Evidence is immutable and linked to actual retained bytes | TRUNCATE/CASCADE guards, exact-byte rejection, original-outcome bootstrap and retry audit tests |
| Per-invoice rollback and existing qualifications survive | Existing supplier-invoice identity/revision integration tests and retained recovery/reporting tests in full suite |
| Scheduled attempts and projection failures remain visible | Scheduled admission, processing-evidence, dated-projection and receipt-evidence retry integration tests |
| Permission boundaries and architecture remain enforced | Retry controller/application tests and architecture suite |

The independent [review](review.md) approved the integrated correction and the later
test-only cleanup adjustment. The reviewer did not execute tests.

## Commands and observed results

Java 25 and committed Gradle 9.5.0; integration tests use PostgreSQL 16/Testcontainers.
The host's `/tmp` quota prevented Mockito attachment in an initial focused run. Local
verification uses `JAVA_TOOL_OPTIONS=-Djava.io.tmpdir=<task-worktree>/backend/build/accounting-tmp`;
this is an execution-environment adjustment, not a product configuration change.

- Focused rerun: 77 tests passed, no failures/errors. Earlier accounting-focused run
  passed 89 tests with two fixture startup failures; the fixture was corrected and
  those tests passed in the rerun.
- First full run exposed an existing browse-test `TRUNCATE raw_record ... CASCADE`
  cleanup incompatible with the new immutable evidence guards. Cleanup now targets
  only the canonical populations under test; production guards were preserved.
  Four other fixtures used the same broad cleanup: failure tests now scope unique
  run/source data, while raw-browse and Tanda acceptance tests use fresh database
  contexts to retain their exact global-count assertions.
  Result: 2,670 tests, 18 failures, zero errors, eight skipped. All 18 failures were
  these five fixture cleanup failures; no other full-suite test failed.
- Final `./gradlew test spotlessCheck`: **BUILD SUCCESSFUL** in 14m 19s. XML results:
  502 suites, 2,670 tests, zero failures, zero errors, eight skipped (2,662 passed).
  Spotless was applied before this run. This includes the final callback, retained
  projection-history, typed-hold propagation and fixture-isolation corrections.
- Documentation check passed: 1,137 local link targets, 19 source hashes, 217
  requirement dispositions, 19 skills and 32 installed hashes.
- Comment-policy check passed against `origin/main`: 344 grandfathered tokens.
- Patch whitespace check passed.

## Unverified conditions and limits

No production or source-system operation, replay, backfill, push, issue publication,
merge or deployment occurred. No frontend changed, so frontend checks are inapplicable.
The eight skipped tests cover opt-in CTB retained capture/waste and live recipe access,
live LLM and invoice extraction evaluations, and Lightspeed retained-report/full-history
rehearsals. They were not enabled for this local-only implementation.
The sanitized fixture and simulated transport failures establish implementation behavior,
not live parser coverage, source completeness or successful recovery of existing data.

Interrupted in-flight claims intentionally remain blocked without automatic or explicit
takeover. Pre-byte SFTP listing/download failures retain poll evidence but cannot consume
a digest-specific delivery budget. Callback-derived due-slot association is qualified;
unobserved historical configuration and admissions remain unknown. Invoice identity,
stocktake membership/withdrawal authority and original Tanda capture proof remain gates
in the [recovery procedure](../../operations/processing-failure-recovery.md).
