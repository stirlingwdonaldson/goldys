# Database review fixes — 3 December 2026

Local implementation against `a4cc8cd43dc9fe7deb96018dc377569969c2e0a8` (PR #313).
The initial fetch found no intervening main changes. Work was performed in isolated
task worktrees, with GPT-6.1 Sol implementation and independent review agents.
No push, merge, deployment, production database access, source call, credential access
or production data repair was performed. The original review's production findings
remain attributed evidence, not observations repeated by this implementation task.

## Finding dispositions

Commit IDs below are on the integrated local branch `codex/database-integrity`.
Test links name desired-behavior regressions, not the review's defective assertions.

| Finding | Disposition and integrated commit | Code and regression evidence |
|---|---|---|
| F1 | Fixed, `f579e6af`: shared daily-domain transaction lock before canonical/override/rule/projector reads or writes; actual READ COMMITTED isolation checked. | [Lock](../../backend/src/main/java/com/goldys/platform/canonical/DailySalesWriteLock.java), [writer](../../backend/src/main/java/com/goldys/platform/canonical/CanonicalDailySalesService.java), [projector](../../backend/src/main/java/com/goldys/platform/reconciliation/DailySalesProjector.java). [PostgreSQL regressions](../../backend/src/test/java/com/goldys/platform/reconciliation/DailySalesTriggerIntegrationTest.java) observe a blocked advisory lock before releasing the first transaction, assert final canonical/resolved agreement, and cover absent keys, rebuild, overrides, rule save/delete and joined isolation. |
| F2 | Fixed, `5b357183`: independent read-only REPEATABLE READ provenance transaction. | [TrustService](../../backend/src/main/java/com/goldys/platform/application/TrustService.java), [snapshot regression](../../backend/src/test/java/com/goldys/platform/application/TrustServiceIntegrationTest.java) commits a different projection between real reads and checks coherent amount/source/tolerance/trust, including an outer READ COMMITTED transaction. |
| F3 | Fixed, `0e9f8cfa`: invalidate the former deleted-sale date before supersession, retaining new-date invalidation. | [Canonical writer](../../backend/src/main/java/com/goldys/platform/canonical/CanonicalDeletedSaleService.java), [old/new-date and rebuild-equivalence regression](../../backend/src/test/java/com/goldys/platform/canonical/DeletedSaleListIntegrationTest.java). |
| F4 | Fixed by withholding unsafe historical payment replay, `9da747b1`; direct backfill also fails before parsing/writing. Ordinary received observations remain available. | [Replay runner](../../backend/src/main/java/com/goldys/platform/connectors/lightspeed/LightspeedPaymentReplayRunner.java), [ingest service](../../backend/src/main/java/com/goldys/platform/connectors/lightspeed/LightspeedPaymentIngestService.java), [A→B→historical-A/retry history regression](../../backend/src/test/java/com/goldys/platform/connectors/lightspeed/LightspeedPaymentValidationIntegrationTest.java). This does not recover missing payments or repair existing history. |
| F5 | Fixed, `4d460b7d`: select matching active pull runs under admission lock, independent of newer terminal polls; no age-based admission bypass. | [Admission](../../backend/src/main/java/com/goldys/platform/ingestion/IngestionService.java), [older-active/newer-poll and running-poll regressions](../../backend/src/test/java/com/goldys/platform/ingestion/RunConnectorConcurrencyIntegrationTest.java). Startup interruption recovery still requires a single active application process. |
| F6 | Fixed, `c99e95b8`: sanitize CTB parser failures at raw-aware boundaries, retain safe classification and exact raw UUID, discard source-bearing causes. | [Shared boundary](../../backend/src/main/java/com/goldys/platform/connectors/ctb/CtbEvidenceParsing.java), [parser regression](../../backend/src/test/java/com/goldys/platform/connectors/ctb/CtbEvidenceParsingTest.java), [durable detail/stack/log regression](../../backend/src/test/java/com/goldys/platform/ingestion/ConnectorRunnerTest.java). Safe outer wrappers may retain already-sanitized exceptions. |
| F7 | Fixed, `c99e95b8`: stable advertised population, exact page counts, unique header identities and cap exhaustion failures; independent datasets continue. | [Backfill](../../backend/src/main/java/com/goldys/platform/connectors/ctb/CtbDetailBackfillConnector.java), [cap/early-empty/changed-population/valid-completion tests](../../backend/src/test/java/com/goldys/platform/connectors/ctb/CtbDetailBackfillConnectorTest.java). Failures reference retained pages; PARTIAL does not certify source completeness. |
| F8 | Fixed, `c99e95b8` and review follow-up `1f71c704`: revenue requires array data and valid count metadata; delivered population must match before canonical publication. | [Client](../../backend/src/main/java/com/goldys/platform/connectors/ctb/CtbClient.java), [parser](../../backend/src/main/java/com/goldys/platform/connectors/ctb/CtbRevenueParser.java), [connector](../../backend/src/main/java/com/goldys/platform/connectors/ctb/CtbConnector.java). [Client tests](../../backend/src/test/java/com/goldys/platform/connectors/ctb/CtbClientTest.java), [shape/empty tests](../../backend/src/test/java/com/goldys/platform/connectors/ctb/CtbRevenueParserTest.java), [false-empty/short/overfull/changed/cap/complete/watermark tests](../../backend/src/test/java/com/goldys/platform/connectors/ctb/CtbConnectorTest.java). |
| F9 | Fixed, `3baf0b49`: unsupported closing-stock stat/table summaries rejected centrally; existing saved documents render an unavailable notice. No last-snapshot policy introduced. | [Presentation validation](../../backend/src/main/java/com/goldys/platform/semantic/catalog/MetricCatalog.java), [renderer](../../backend/src/main/java/com/goldys/platform/reporting/WidgetRenderer.java), [saved-document tests](../../backend/src/test/java/com/goldys/platform/application/SavedDashboardApplicationServiceTest.java), [renderer tests](../../backend/src/test/java/com/goldys/platform/reporting/WidgetRendererTest.java). Daily stock charts remain supported. |
| F10 | Fixed, `3baf0b49`: shared range/plan/output/calendar budgets, SQL limits for dimension reads, SQL aggregates preserving larger product-backed histories. | [Limits](../../backend/src/main/java/com/goldys/platform/semantic/catalog/MetricExecutionLimits.java), [admission regressions](../../backend/src/test/java/com/goldys/platform/semantic/catalog/MetricExecutionLimitsTest.java), [dimension limits](../../backend/src/test/java/com/goldys/platform/reconciliation/MetricDimensionReadLimitsTest.java), [large-history SQL regressions](../../backend/src/test/java/com/goldys/platform/reconciliation/ProductMetricAggregationIntegrationTest.java), [comparison preflight](../../backend/src/test/java/com/goldys/platform/reporting/CompareMetricPeriodsToolTest.java). |

## Reporting compatibility and bounds

The owner explicitly selected preserving larger governed reports rather than imposing
a blanket 100,000-product-row refusal. Ungrouped product metrics, top sellers, product
trust and food/beverage totals now aggregate in SQL. Tests use more than 100,000
synthetic resolved rows and compare missing/conflict/source/timestamp handling and
food/beverage classification edge cases. The existing Java classification policy is
shared through `ClassifiedSalesTotals.fromAggregates`; its threshold, rounding and
OTHER handling are unchanged.

The product fixture inserts into the real disposable resolved-product table. The
food/beverage fixture uses a transaction-local temporary relation with the reporting
view's columns to exercise SQL reduction and policy independently of classification
setup. It does not measure the real view's join cost or upstream classification accuracy.

The 3,661-inclusive-day ceiling matches the existing source-ranking history boundary.
Tool plans admit at most six prepared queries. Plans and saved-dashboard renders
reserve 100,000 calendar visits and 40,000 output points; product results additionally
limit group-days and points. Payment, labour,
reservation and sale-item category reads use a 100,000-row SQL sentinel and fail
explicitly when exceeded. There is no truncated financial result. See the exact
[catalogue limits](../metrics/catalog.md#execution-and-summary-limits) and
[decision record](../decisions/2026-12-03-metric-execution-bounds.md).

These are range, returned-data and allocation bounds, not a wall-clock or physical
database scan/sort guarantee. Distinct/grouped SQL may still scan substantial history.
Source-specific detail/ranking/export contracts retain their separate bounds and
qualifications. Unsupported or excessive saved-widget queries show unavailable states;
no missing value is replaced with zero.

## Verification evidence

All runtime mutations and concurrency tests use disposable PostgreSQL 16/Testcontainers,
Java 25 and the committed Gradle 9.5.0 wrapper. Database/build suites were run sequentially.
Gate counts overlap and must not be added as a unique-test total.
The integrated command is `./gradlew --no-daemon --no-configuration-cache --max-workers=1 test spotlessCheck`
from `backend/`; it preserves the repository's full test task while limiting host concurrency.

| Gate | Observed result | Local evidence |
|---|---|---|
| Ingestion/CTB expanded focused gate | 249 tests, 28 suites; zero failures/errors/skips; Spotless passed | `/tmp/goldys-ingestion-focused-final.log`, `/tmp/goldys-ingestion-focused-results/` |
| Admission teardown follow-up | 52 tests, 2 suites; zero failures/errors/skips | `/tmp/goldys-ingestion-admission-final.log`, `/tmp/goldys-ingestion-admission-results/` |
| Revenue population follow-up | 119 tests, 4 suites; zero failures/errors/skips; Spotless passed | `/tmp/goldys-ingestion-revenue-followup-final.log`, `/tmp/goldys-ingestion-revenue-followup-results/` |
| Reconciliation focused gate | 101 tests, 11 suites; zero failures/errors/skips; Spotless passed | `/tmp/goldys-reconciliation-evidence/` |
| Reporting focused gate | 365 tests; zero failures/errors/skips; Spotless passed | `/tmp/goldys-reporting-focused.log`, `/tmp/goldys-reporting-results-365/` |
| Final reporting dimension follow-up | 57 tests; zero failures/errors/skips; Spotless passed | `/tmp/goldys-reporting-final-dimensions.log`, `/tmp/goldys-reporting-results-final-57/` |
| Integrated full backend gate | 2,461 tests across 469 suites: 2,453 passed, 8 skipped, zero failures/errors; Spotless passed; 9m 42s | `/tmp/goldys-database-integrated-test.log`, `/tmp/goldys-database-integrated-results/summary.json` |
| Release follow-up full backend gate | 2,464 tests across 469 suites: 2,456 passed, 8 skipped, zero failures/errors; Spotless passed; 8m 50s | `/tmp/goldys-database-release-final-test.log`, `/tmp/goldys-database-release-final-results/summary.json` |
| Integrated documentation/comment checks | Passed: 1,012 local links, 19 source hashes, 217 dispositions, 19 skills, 32 installed hashes; comment ratchet passed (344 grandfathered tokens); diff whitespace clean | `python3 ops/agents/check.py`, `python3 ops/agents/comments.py`, `git diff --check` |

Earlier attempts exposed an incomplete synthetic payment fixture, obsolete assertions
for detailed parser messages/safe wrapper causes, a decimal-scale-only assertion, and
a stale Spotless configuration-cache error. Those were corrected before the passing
focused gates. Configuration caching was disabled for subsequent verification.
Initial sandbox cache-write denials ran no tests and were resolved through approved
test-only execution with the existing Gradle cache.
No failure was treated as production evidence or hidden by skipping a test.

The eight skipped tests retain their existing environment opt-ins: two CTB live recipe
access tests, two CTB retained-capture/waste rehearsals, the invoice PDF live LLM
evaluation, the Lightspeed full-history rehearsal, the retained Lightspeed CSV coverage
check, and the conversational live LLM evaluation. Their credentials, external calls
or optional evidence inputs were not enabled for this run. The full XML results are
retained in `/tmp/goldys-database-integrated-results/`.

Retained-source parser checks passed 2/2 revenue rows, 30/30 stocktake headers and
443/443 stocktake lines. These are retained local samples, distinct from the synthetic
fault/concurrency/large-history fixtures. Neither establishes current live-source
completeness or a general accuracy percentage.

## Independent review

Fresh-context Sol code review found no actionable defect in F1–F3 or F4–F8. The
ingestion review identified the false-empty revenue population gap, which was fixed
in `1f71c704` and independently re-reviewed without findings. An optional F2 suggestion
was to strengthen the projection-lag timestamp fixture; the existing intervening-commit
test and documented source/projection timestamp distinction remain the delivered scope.

Fresh-context integrated correctness and test-engineer reviews of `3baf0b49` found no
actionable defects or required regression gaps, subject to the full execution gate.
The test reviewer suggested optional explicit expected-value assertions pinning the
classification threshold/tax/unresolved policy independently of the shared helper.
The delivered test checks SQL/Java parity; the policy extraction itself is unchanged.
Reviewers inspected code/tests without editing or executing suites; execution belongs
to the implementation/root sessions. Reviews do not authorize operations or publication.

The subsequent release review found that overlapping revenue pages could satisfy row
counts while repeating revenue identities. A pull-wide identity check now rejects
duplicates before watermark filtering or publication. Three regressions cover within-page,
cross-page and pre-watermark duplicates; successful population fixtures use unique IDs.
The reviewer independently approved the correction, and the full release gate above
passed. The same eight environment-gated tests remained skipped. Agent-guidance (13),
release-preflight (6), and Pi deployment-contract (18) tests also passed.

## Migration, locking and operational handoff

No migration was added or modified, including V129/V130; no frontend file changed.
There is no schema rollback step for these fixes. The behavior changes still require
a coordinated application rollout. Read the [daily lock/snapshot decision](../decisions/2026-12-03-daily-sales-serialization.md)
and [ingestion handoff](ingestion-integrity-2026-12-03.md).

Drain and stop old writers before starting the replacement: old binaries do not
cooperate with the daily lock, and startup recovery assumes prior workers stopped.
Daily writes serialize across dates and wait behind daily rebuilds. Independent
provenance snapshots need pool capacity when called inside another transaction.
Keep historical payment replay disabled; enabling it now fails startup explicitly.
After an approved rollout, a separately approved application rebuild can recompute
stale projections from canonical evidence. No production repair occurred here.

D1–D4 are separately assessed in the [operational safeguards follow-up](database-review-followup-2026-12-03.md),
commit `99c5dd97`. Deliverables are concrete role-separation, per-table canonical
protection, representative performance and restore-rehearsal designs. No broad
security/schema rewrite or unmeasured indexes were introduced. Runtime superuser
privileges are not constrained by triggers; checksums do not prove recoverability.

Publication/push, merge, deployment, production inspection/repair, role/grant changes,
source calls, index installation, backup access and restore rehearsal require separate
approval. Remaining business decisions include closing-stock period aggregation,
recovery objectives/retention and permission mapping. Winner rules, source identities,
temporal policy and permission grants are unchanged.

Unchecked: production data/state, source completeness, representative load/lock waits,
restore readiness, browser/export acceptance and public CI. Frontend checks were not
run because frontend files are unchanged. Material remaining risks include excessive
runtime privileges, application-dependent canonical protection, large scan/rebuild
costs, single-process startup recovery and unproven recovery readiness.
