# Evidence index

Evidence distinguishes local execution, inspected code, historical reports, CI, deployment and observation. Times use Australia/Melbourne; exact command timestamps will be retained with subsequent runs.

| ID | Date / revision / environment | Command or source | Result | Limitations |
| --- | --- | --- | --- | --- |
| E001 | 2026-12-03 / main 40a301ba / isolated local clone | `git fetch --prune && git status -sb && git log --oneline -5 origin/main && gh pr list --state all -L 10` | Fetch succeeded with network escalation; #313/#314 merged | Does not prove deployed revision or CI result; initial original-checkout fetch denied, no original mutation |
| E002 | 2026-12-03 / GitHub read-only | `gh issue list --state open --limit 100 --json number,title,body,url` | [Retained issue snapshot](evidence/issues.json) | Issue text is scope/evidence pointer, not proof of operation |
| E003 | 2026-12-03 / assessment 40a301ba | Existing assessment README in separate checkout | Reviewed verdict, evidence limits and dependencies | No fresh private samples, database controls, live source calls or production operations |
| E004 | 2026-12-03 / local Java 25.0.4.1, Gradle 9.5.0, Docker 29.8.1 | `./gradlew --version` and `docker version --format '{{.Server.Version}}'` | Available under approved escalation | Default sandbox cache/socket denied; no production container operated |
| E005 | 2026-12-03 / programme docs | `python3 ops/agents/check.py` | Passed: 1028 links, 19 source hashes, 217 dispositions, 19 skills, 32 installed hashes | Intermediate documentation revision; rerun at final revision |

## Locally executed candidate checks (uncommitted work on 40a301ba)

- CTB recheck: `./gradlew spotlessApply test --tests '*CtbRevenueCaptureIntegrationTest' --tests '*CtbConnectorTest' --tests '*CtbRevenueParserTest'`; passed39s, 58 selected tests, zero failures/skips. Exact XML and log retained in [CTB evidence](evidence/ctb-recheck/command.log).
- Receipt queue initial focused16 checks passed; [retry integration XML](evidence/focused-initial/TEST-com.goldys.platform.reconciliation.ReceiptEvidenceProjectionRetryIntegrationTest.xml) is retained with the other selected reports. No application-process kill claimed.
- Issuance/security backend focused checks passed; logs retained locally at `/tmp/goldys-issuance-focused.log`, `/tmp/goldys-issuance-auth-recheck.log`, `/tmp/goldys-issuance-workbook-final.log`. The subsequently added MockMVC issuance test failed its first combined run because its POST fixture omitted CSRF; fixture corrected with filters retained. See combined verification below.
- Database crash: `./gradlew spotlessApply test --tests '*DatabaseCrashRecoveryIntegrationTest'`; passed38s after harness port fix. [Command log](evidence/crash-recovery/command.log) and [XML](evidence/crash-recovery/DatabaseCrashRecoveryIntegrationTest.xml), one selected test, PostgreSQL16.15, enabled fsync/synchronous_commit/full_page_writes. Five committed raw records, two daily history versions, one committed receipt and pending-state exact; interrupted canonical write rolled back, retry/rebuild parity. First harness failure was port reassignment and retained separately under `/tmp/goldys-database-crash-recovery-first-failed.log`.
- Earlier frontend: `bun run typecheck && bun run lint && bun run test --maxWorkers=2`; 162 files/945 tests pass. First unrestricted run had two timing failures during CPU contention and a stale-module/new-test mismatch while validation was being edited. Stable rerun had no failures; no test timeout/expectation was relaxed. Typecheck/lint/build pass after task cache relocation for temporary-storage quota. Five Playwright browser cases pass on port3197 using intercepted synthetic data; screenshots inspected at1280/390. Logs and screenshots retained in `evidence/frontend-final/`.

The preceding runs predate A2/C4 completion. They are slice evidence only, not the final integrated build, CI, deployed behaviour, source controls or operational observation.

- C4 serialization recheck: focused log retained in [command log](evidence/c4-serialization/command.log); independent reviewer cleared shared domain lock ordering and READ COMMITTED visibility. Implementer reported25 tests; XML was overwritten by the next focused run before retention, so the final combined XML must substantiate the count.
- C5 receipt metrics and optional monitor: focused Gradle/Spotless and26 Python fixture checks pass; retained XML/logs in `evidence/receipt-metrics-monitor/`. Independent security review found no blockers. No real HTTP/Sentry delivery, endpoint routing or activation tested.

- A3 first focused run:159 tests,158 passed and one meaningful equal-value recapture failed. The retained real sample exposed canonical numeric precision comparison against PostgreSQL four-place storage. Assertion retained; scale-aware equality corrected the defect, and all12 parent-publication tests passed the first full run below. Initial XML retained locally at `/tmp/goldys-dependability-evidence/inventory-parent-initial/`.
- Repository refresh after these slices still found main `40a301ba`, latest PR314/313 merged. No push/merge/deployment occurred. Intermediate `git diff --check`, docs checker (1038 targets) and comment ratchet (344 grandfathered source tokens) passed; final checks remain necessary after active edits.

- C6 actual application-process crash: one test passed40.484s, Gradle51s +Spotless. [XML](evidence/application-crash/test.xml) timestamp `2026-12-03T07:00:17.410Z`; [command log](evidence/application-crash/command.log). The actual main application runs in an isolated child JVM with cleared environment and disabled external sources; only that child is killed. PostgreSQL16.15 stays running, with fsync/synchronous_commit/full_page_writes verified on. Two committed raw payloads and two canonical versions remain exact, pending generation survives, matching application restart drains it and authorized owner payment120/staff denial pass. This is one isolated payment scenario and facade authorization, not HTTP login, deployed settings, source coverage or full-service backup restore.

- A4 unscoped product webhook: focused139 tests (54 fastTest +85 integration/security/architecture), no failures/errors/skips, Spotless passes. XML/log retained in `evidence/product-scope/`. Real retained CSV is wrapped in explicitly synthetic date/site metadata; tests establish exact raw-byte retention, terminal PARTIAL run/failed PARSED stage, authentication and unchanged canonical/resolved snapshots. They do not establish valid reporting scope or production configuration.

## Combined verification and corrections

The first complete backend run (`./gradlew --no-configuration-cache spotlessApply test spotlessCheck`) executed2554 tests in11m8s:28 failures,8 skips. [Log and failed-test XML](evidence/backend-first-combined/command.log) plus a complete suite manifest are retained. Failures were not ignored: the issuance API fixture lacked CSRF; one cleanup omitted the new revenue FK child; payment/reservation fixtures rebuilt without draining durable work; Tanda public-health assertions predated unresolved-failure overlays; static diagnostic redaction had removed useful trusted raw UUIDs. The raw-reference defect is corrected with typed UUID metadata through connector wrappers, preserving confidentiality and the original linkage assertions. Focused and final combined reruns are required.

The first full run did pass all12 inventory parent-publication cases, including the corrected real-sample precision regression, and retained rebuild serialization/application/database crash cases. Those bounded passes do not make the failed overall run successful.

A fresh reviewer also found summary percentage formatting inconsistent with detail sheets. The summary now uses the same unit formatting, with a concrete retained-ratio regression. Root found source-only row keys expanded multiple connector logs; source/connector identity and unique accessible targets fix this, with a two-connector regression.

Final frontend after that fix: typecheck/lint,162 files/946 tests and build pass; [retained command output](evidence/frontend-final/connector-identity-final.log). Five final built-app Playwright cases pass26.9s on isolated3197, all API data synthetic/intercepted; [browser log](evidence/frontend-final/browser-final-candidate.log) and screenshots retained. No actual Excel-client or deployed browser check is claimed.

Focused correction rerun:159 tests, zero failures/errors/skips and Spotless pass; [log](evidence/integration-fixes/command.log), XML and manifest retained. Its preceding attempted run had two fixture failures: Tanda cleanup retained another test’s unresolved run, and workbook assertion omitted the retained decimal scale. Test isolation and expected exact scale were corrected without relaxing production contracts. Final revenue UUID refinement then passed94 tests with zero failures/errors/skips and Spotless; [log](evidence/ctb-final-typed-evidence/command.log), XML and manifest retained. Independent recheck confirms malformed/incomplete revenue references now survive redaction and no reviewer code finding remains.

The final combined backend run is bound to local source candidate `f5f5a535f4466793bfecb1e347530b8f5a0bdaa8` through the [source manifest](evidence/candidate-source-sha256.json). Staging/committing did not modify source bytes during execution. No push, CI run, deployment or operational verification is implied.

The second full run exposed additional interactions after the focused pass: new issuance API `csrf()` test helper replaces the shared Spring CsrfFilter token repository, suppressing login cookies in three later baseline tests; twelve CTB tests require trusted raw UUIDs in safe failure messages. Installed spring-security-test6.5.0 bytecode confirms repository replacement via reflection, without restoration. The issuance test now uses real login cookie/header and additionally verifies missing-token denial; baseline authentication tests remain unchanged. CTB static guidance retains the trusted UUID in both safe message and typed metadata, with original assertions retained and typed assertions added. The second run is not a passing certificate; final rerun is required.

Second combined run:2561 tests,15 failures,0 errors,8 skips in11m9s; [command log](evidence/backend-second-combined/command.log), failed XML and complete manifest retained. All15 failures belong to the two interactions above. Corrected boundary run:141 tests, zero failures/errors/skips, SpotlessApply and SpotlessCheck pass56s; [log](evidence/boundary-fixes/command.log), complete selected XML and manifest retained.

Final source candidate is `e2c86a72932b0d3016ce45ca58afccf620a95730`; [final source SHA-256 manifest](evidence/final-source-sha256.json) records2468 backend/frontend/ops files. The corrected full run uses these bytes. Earlier candidate/failed results remain historical evidence, not a certificate for this revision.

The eight environment-gated skips in both full attempts were inspected against test annotations: two CTB live-access cases; retained CTB capture/waste rehearsals; the full Lightspeed historical rehearsal; a supplied Lightspeed CSV coverage measurement; live conversational LLM evaluation; invoice PDF LLM evaluation. Their protected inputs/live access/explicit opt-ins were not supplied. These are not verified capabilities. No credentials or production/source calls were used to enable them.

## Final local verification

`./gradlew --no-configuration-cache test spotlessCheck` passed in11m3s on source candidate `e2c86a72932b0d3016ce45ca58afccf620a95730`. Root inspected all487 XML reports:2561 tests,0 failures,0 errors,8 environment-gated skips (2553 executed). [Complete XML manifest and skip identities](evidence/backend-final/manifest.json) and [command log](evidence/backend-final/command.log) are retained alongside every XML report. The2468 final source hashes remain unchanged after the run. Environment: Java25.0.4.1, Gradle9.5.0, owned PostgreSQL16/Testcontainers; final log completed3December2026 about18:52 Melbourne.

This combined pass includes CTB capture membership/order/precision, retained failures and confidentiality, owner-only issuance API/lifecycle/workbook, projection retries/readiness/rebuild serialization, and the bounded actual application-JVM and fsync-enabled database crash scenarios. Existing authentication tests pass unchanged with the real-cookie issuance test. No protected/live/skipped test was enabled to obtain this result.

Final frontend evidence remains162files/946 tests, typecheck/lint/build and5 synthetic built-app browser cases. Optional monitor verification remains26 Python fixture tests; no monitor/source/Sentry connection or activation occurred. Documentation and comment checks passed during final preparation and will be repeated after the final review record. All results are local, not CI/deployed/operational acceptance.

[Fresh independent final review](review-final.md) verified actual487 XML reports, source hashes, core test outcomes and frontend logs. No outstanding blocking code finding. Coordinator concurs with AWAITING OPERATIONAL ACCEPTANCE; all nine operational gates remain open.

Final documentation checks passed:1066 local link targets,19 source hashes,217 dispositions,19 skills,32 installed hashes; comment ratchet344 grandfathered tokens. Source/prose diff whitespace check passes excluding verbatim evidence files. Retained test logs/XML contain original trailing whitespace, deliberately preserved rather than modifying execution evidence. Final main refresh remains40a301ba; no publication occurred.

## Reopened verification loop — 4 December 2026

Earlier “final” passes/reviews above certify the prior source candidate only. The
new request reopens local implementation acceptance for CTB scope loss, unrelated
original issuance, live-dependent archive access and nondeterministic scheduling.
Refreshed main remains `40a301ba`; starting tip is `ce2a4b96`. No CI, deployment or
operational result has been obtained in this loop.

- Coordinator independently inspected five retained XML suites in
  `evidence/review-loop-issuance-projection/`: 42 tests, zero failures/errors/skips.
  They include 24 dated retry cases, five rebuild interleavings, four receipt
  retry cases, eight issuance integration cases and one issuance API case. The
  command log reports Spotless and test success. Fresh Sol reviewer independently
  verified these artifacts and found no blocker in R2/R3.
- Earlier attempts are retained: scheduler helper first assumed an unwrapped
  Spring runnable; actual registration uses an outcome-tracking wrapper. The
  helper now checks the registered task identity and resolved delay before
  cancelling precisely the five retry schedules. Later compile attempts caught
  unfinished shared CTB API/test edits; those attempts are not passing evidence.
- Issuance focused frontend checks: 12 tests pass. Ordinary focus-triggered query
  refetch tests confirm denied cached history and retained figures disappear.
- Connector scope display first failed an immediate focus assertion; Radix
  restores focus asynchronously. Waiting for that observable focus restoration
  yields four focused passes without changing component behaviour. Both logs
  are retained in `evidence/review-loop-frontend/`.

At that checkpoint combined gates, exact source hashes and recovery review were pending; the later record below supersedes it.

Integrated frontend run passed typecheck, lint, 163 files/952 tests and build;
[retained output](evidence/review-loop-frontend/combined.log). Five built-app
Playwright cases passed on isolated port3197 with synthetic/intercepted data;
[browser output](evidence/review-loop-frontend/browser.log) and desktop/narrow
screenshots are retained. Coordinator inspected the connector-history desktop and
390px issued-report screenshots; table overflow stays inside the existing table,
archive content fits the sheet, keyboard Escape restores scope-detail focus.
Components reused: DataTable, QueryRegion, Sheet, InformationHint and Button; new
FailureScopeDetails composes the shared hint for bounded typed metadata. No deployed
browser, actual Excel-client or source-system behaviour is asserted.

## Frozen reopened source and recovery verification

Source candidate `c6a9efb40d21a0361be9b7d554140fb7f84c0eca` is pinned by the
[2483-file SHA-256 manifest](evidence/backend-review-loop-final/source-sha256.json)
and [V131–V137 migration hashes](evidence/backend-review-loop-final/migration-sha256.json).
The complete backend run passed; prior full-run totals remain historical.

Coordinator parsed actual retained XML: inventory69 tests pass; CTB affected75
tests pass, with zero failures/errors/skips. Independent reviewer also inspected
inventory artifacts and final source. Retained paths are `review-loop-inventory/`
and `review-loop-ctb/`. Failure history is preserved:

- CTB attempt3:144 tests, five existing no-cause confidentiality assertions failed
  after aggregation introduced a cause. Aggregation restored the null-cause
  contract; the original assertions were not weakened.
- CTB attempt4:176 tests,175 pass. New recovery regression incorrectly expected
  six decimal places in existing canonical `numeric(14,4)`. Corrected regression
  checks exact retained `10.123456`, canonical `10.1235` and idempotent published
  retry without new canonical versions. Attempt5:75 tests pass plus Spotless.
- Fresh review identified lossy scale-four manifest normalization and preflight
  trusting recorded length. Exact trailing-zero normalization, actual database
  byte-length preflight and bounded read timeout now pass review. Regressions
  cover understated length, real36MB total and greater-than-four-place values.

Inventory captures use the same immutable preview digest across retries; tests
cover interruption after canonical commit but before audit-stage acknowledgement.
Revenue REQUESTED audit survives interrupted publication. Both operators preserve
ordering/membership holds and require existing connectors WRITE permission. No
source calls or historical data repairs were used in this evidence.

## Complete reopened backend verification

`./gradlew --no-configuration-cache test spotlessCheck` completed successfully in
11m12s on `c6a9efb40d21a0361be9b7d554140fb7f84c0eca`. Coordinator copied and parsed
all490 XML suites:2599 total tests,2591 executed,0 failures/errors,8 environment-gated
skips. [Command log](evidence/backend-review-loop-final/command.log) and
[XML/count/hash/skip manifest](evidence/backend-review-loop-final/manifest.json)
are retained with every original XML file. All2483 source hashes are unchanged.
The eight skip identities match the prior run exactly; their live/private inputs
and opt-ins remain unavailable and those capabilities are not claimed verified.

The final integrated pass includes all new recovery/scopes/issuance/scheduler
regressions and the existing bounded application/DB crash tests. Main was refreshed
to40a301ba with maximum migration130 and no V131–V137 collision; see
[repository refresh](evidence/backend-review-loop-final/repository-refresh.json).
No CI, deployment, actual Excel-client, real source or operational execution is
asserted. The26 prior monitor fixture results remain evidence for unchanged monitor
source; no delivery occurred. Fresh independent Sol review verified all2483 source hashes,7 migration hashes,
554 frontend hashes and490 XML hashes, and parsed the same test totals. Named
recovery/issuance/retry/crash suites execute without skips. No blocking local
code/evidence findings remain; [final review](review-final.md) records the limits.

Final static documentation check passes1,082 local links,19 source hashes,217
dispositions,19 skills and32 installed hashes; comment ratchet passes344 grandfathered
tokens. Source/prose whitespace check passes. Original XML/log trailing whitespace
is retained unchanged. No workflow instructions changed, so host behaviour tests
were not required. All execution results are local.
