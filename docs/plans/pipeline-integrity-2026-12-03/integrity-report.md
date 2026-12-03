# Integrity implementation ledger

Checkout `/tmp/goldys-pipeline/integrity`, branch `codex/pipeline-integrity-facts`, base `1307122d`.
Root performed remote Git preflight; local base/status checked before branch. No push, merge,
deploy, production session, environment file, credential or external source access.

## Dispositions

| Finding | Disposition/evidence |
| --- | --- |
| 2 | Already guarded on base: legacy broad runner fails before scanning, backfill records held failure without canonical writes; exact-raw recovery calls recordMissing. Strengthened PostgreSQL regression with actual A then B correction, historical A withheld, repeated insert-only missing-key recovery, unchanged B and stable historical versions. General ordered broad replay remains deliberately unsupported. |
| 3 | Fixed canonical correction emits prior-date event before supersession as well as current-date event. Committed CSV correction + projection flushing removes D1, counts D2 once and matches full rebuild; canonical versions retained. |
| 6 | Fixed daily rebuild no longer deletes all reconciliation exceptions. Scoped reconciliation preserves product conflicts during daily standing-rule save/delete/rebuild. |
| 10 | Fixed unsupported daily field keys rejected before persistence; inventory and labour overrides require canonical evidence for selected date/department. Denied users still fail permission first, source-backed known zero retained, incremental/full rebuild agree. No field-mixing policy invented. |
| 11 | Fixed provenance reads persisted semantic daily-sales amount rather than independently selecting current canonical source. Owner subsequently authorized new tolerance policy: configured source-priority selects unchanged amount bundle for within-threshold differing observations; absent/ineligible priority holds. Extension includes append-only configurable rule threshold/default .01, persisted applied threshold, min/max spread over every source, provenance explanation and semantic notices. Focused policy gate passed; independent review remains pending. |
| 13 | Fixed ordinary daily/product full rebuilds retain continuously open conflict timestamps, delete stale scoped exceptions and preserve other domains. Startup calls same rebuilt methods. Destructive external truncation cannot preserve deleted history. |
| 15 | Assessed, deferred source/business semantics. Daily, sale-item, reservation and product ordinary inputs do not supply established source-effective instant; services use recording instant for both axes. Business dates remain separate. Receipt-evidence observation time is intentional and unchanged. No source-effective timestamp fabricated. |
| 16 | Defense in depth, not active corruption reproduced. Bitemporal fact/provenance fields updatable=false; supersede validates one-time monotonic closure; no arbitrary application canonical update/delete path found. Added V129 stage append-only DB trigger with insert/retry allowed and update/delete forbidden. Canonical-wide DB enforcement deferred pending per-table legitimate supersession/repair contract audit; raw protection unchanged. |
| corrected null non-finding | Normal Lightspeed ingestion validates quantity/amount before canonical writes. Programmatic canonical write facade and nullable schema can admit missing values; no real legacy-row evidence inspected. No demonstrated normal-ingestion defect or parser reliability claim. Projector coercion unchanged; broader legacy validation/missing projection migration not silently imposed. |

## Local commits before policy extension

- `e311a274` prior sale-date invalidation and insert-only recovery regression.
- `472cc994` scoped conflict persistence and stale cleanup across full rebuilds.
- `69db32f8` supported daily key/source-backed override enforcement.
- `525769a7` persisted provenance amounts through semantic resolution query.
- `302f67aa` V129 immutable ingestion-stage evidence.

## Executed checks

- Default sandbox `./gradlew spotlessApply fastTest --console=plain`: initial attempt could not write Gradle wrapper cache; no test result.
- Approved escalated `./gradlew spotlessApply fastTest --console=plain`: PASS, 2m15s (`/tmp/goldys-pipeline/integrity-fast.log`).
- Approved escalated `./gradlew spotlessApply test --tests '*CanonicalSaleItemMetadataIntegrationTest' --tests '*DailySalesProjectorIntegrationTest' --tests '*ProductSalesProjectorIntegrationTest' --tests '*InventoryOverrideServiceTest' --tests '*LabourOverrideServiceTest' --tests '*ResolutionRuleServiceTest' --tests '*TrustService*' --tests '*ResolutionStateQueryTest' --tests '*LightspeedSaleItemRecoveryIntegrationTest' --tests '*LightspeedSaleItemReplayRunnerTest' --tests '*DatabaseMigrationTest' --console=plain`: PASS, 1m33s (`integrity-focused.log`). This precedes tolerance-policy extension and final extra equivalence tests.
- `./gradlew spotlessApply test spotlessCheck --console=plain`: full pre-policy gate interrupted via owned session Ctrl-C at root request for host resource pressure. Spotless passed in run before interruption; no full-suite pass claimed (`integrity-full.log`). One immediately superseded duplicate full invocation was canceled before tasks to avoid overlapping same-checkout execution.
- `./gradlew spotlessApply compileTestJava --console=plain`: PASS, 29s (`integrity-policy-compile.log`), initial policy extension compiles. Subsequent small compatibility/notice/test edits still need final format/check.
- `python3 ops/agents/check.py`: PASS, 930 local links, 19 source hashes, 217 dispositions, 18 skills, 32 installed hashes (`integrity-docs.log`). Static docs checks only.

## Independent review and limitations

Root will assign a fresh GPT-6.1 Sol reviewer after policy completion. Do not consider
implementation independently reviewed from this ledger. Reviewer should inspect prior/new
date event transaction handling, scoped exception stale cleanup/first-open timestamp,
source-backed override bucket checks, configured priority/tolerance/missing rules, unchanged
product semantics, persisted provenance during projection lag and stage trigger allowing inserts
without interfering with legitimate canonical supersession.

Real-source fixture inventory/measurements and combined backend/frontend verification belong to
root. Local regression fixtures are synthetic except pre-existing fixture suites; no optional
LIGHTSPEED_EVIDENCE_CSV evidence run claimed. No operational acceptance, parser reliability,
production migration application, publication or CI result claimed.

## Authorized policy extension and final focused gate

Owner explicitly chose configured source priority, holding if none is configured. Policy
commit `31bc92ce` implements V130, future `agreementTolerance` API input/read field, .01
new-rule default and existing-threshold preservation for omitted inputs, all-source max/min
spread, unchanged selected source bundle, persisted applied threshold and visible semantic
notices. Product tolerance semantics remain separate. Contract:
`docs/contracts/daily-sales-resolution.md`. Reporting author owns matching optional frontend
DTO/demo/editor preservation and visible long-notice summary; no threshold editor added.

Executed `./gradlew spotlessApply test --tests '*DailySalesResolverTest' --tests '*ResolutionRuleServiceTest' --tests '*TrustServiceIntegrationTest' --tests '*SalesMetricExecutorTest' --tests '*DatabaseMigrationTest' --tests '*ProductSalesProjectorIntegrationTest' --tests '*DailySalesProjectorIntegrationTest' --tests '*InventoryProjectorIntegrationTest' --tests '*LabourProjectorIntegrationTest' --tests '*ResolutionStateQueryTest' spotlessCheck --console=plain`: PASS, **114 tests, 0 failures, 0 errors, 0 skipped**, 11 XML suites, 4m1s (`integrity-policy-tests.log`). Root handles one combined final full backend run because parallel full suites exhausted host memory.

A final follow-up carries operand notices through derived ratios, differences and department
percentages, deduplicating identical text while retaining distinct qualifications. New regression
covers tolerance notice for average spend/FOH cost percentage and all eight formula operand
contracts. Initial focused `./gradlew spotlessApply fastTest --tests '*DerivedMetricExecutorTest' spotlessCheck --console=plain` ran 80 tests with one failure: old food-share test expected no notices, while the fix correctly preserved the existing food mapping/tax qualification. Updated that assertion to require the existing qualification. Final rerun PASS: **80 tests, 0 failures/errors/skips**, 22s (`integrity-derived-tests-final.log`), with Spotless. Follow-up commit `0a0bdf26`.

A temporary sandbox quota error prevented ordinary exec despite ~2.3GB free on /tmp. Escalated
inspection worked; no production files touched. Root moved its own node_modules artifacts;
ordinary exec recovered. No test failure is attributed to quota: the derived assertion failure
above was separately inspected and corrected.

Further null-reachability inspection: current historical-repair and history-recovery manifest
paths also reject missing quantity/amount. No current legitimate ingestion caller demonstrated
null-to-zero publication. Programmatic facade/schema permissiveness remains defense-in-depth
work rather than a proven normal-ingestion issue.


## Final author handoff

All changes committed locally through `0a0bdf26`; no uncommitted tracked changes at handoff.
Independent review is pending and root owns combined full backend/frontend verification.
Final gates observed: policy/integrity 114/114, derived 80/80, docs static checker pass.
The full backend test command was attempted but interrupted for resource pressure; it is not
reported as passed. No frontend verification was run from this author clone. Seven commits
are unpublished; no push, merge or deployment performed.

Reviewer target diff: `1307122d..0a0bdf26`, with especially substantive authorized extension
`31bc92ce` and derived notice propagation `0a0bdf26`. Check eight other derived formulas,
difference and department paths for notice preservation and deduplication; base numeric outputs
must remain unchanged. Parent will integrate reviewed frontend tolerance disclosure separately.
