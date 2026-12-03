# Dependency-ordered work ledger

Candidate: isolated branch `codex/dependability-programme`, based on `40a301ba`. Local implementation and independent slice reviews do not establish operational acceptance. Coordinator owns integration, evidence and this ledger; Sol agents own the bounded files below. No production operation or publication is authorized.

| Slice | Failure and consequence | Implementation / exclusive owner | Verification and independent review | Status / remaining dependency |
| --- | --- | --- | --- | --- |
| B0 baseline | Stale assessment can direct incorrect changes | Coordinator: current main, issues, requirements, owner decisions | Main refreshed; 30 issue bodies retained; all held data in scope | Local baseline established; deployed state unknown |
| A1 revenue | Partial members or overlapping captures can replace correct daily revenue | Ingestion: CTB revenue capture/publisher, canonical extension, V131 | 58 focused tests; missing/moved member review finding fixed and rechecked | Local prevention reviewed; independent source controls/absence authority open |
| C1 receipt projections | Failed refresh disappears after canonical commit | Operations: durable generation queue/listener, V132 | 16 focused tests; transaction rollback, retry, overlapping generations; independent review clear | Local prevention reviewed; deployed recovery open |
| C2 diagnostics | Arbitrary exceptions leak credentials or payloads | Reporting: connector diagnostic boundaries and safe failure types | Focused tests; pre-runner leakage and extensible classifications corrected; combined suite exposed lost raw references, typed UUID propagation fixed and security rechecked | Local prevention reviewed; historical rows not rewritten |
| B1 issuance | Reopening a mutable report loses the exact issued result | Reporting backend / coordinator frontend: immutable snapshots, exact workbook, owner-only API, linked corrections, V133 | Focused backend lifecycle/access/workbook tests; final frontend 946 tests, build, five combined browser cases; independent review clear | Complete backend suite passes; runtime issuance acceptance open |
| C3 DB crash | A successful synthetic restart can hide unsafe durability settings | Operations: owned PostgreSQL16 SIGKILL/restart integration test with fsync on | One test passes, committed raw/history/receipts conserved and pending retry/rebuild parity; independent bounded review clear | App JVM test also passes; protected full-service restore open |
| A2 failure history | Newer success hides unresolved older failed scopes | Ingestion backend / coordinator frontend: retained health and bounded safe history, V135 | Initial99 and focused83 backend checks; uppercase historical secret and composite-source key findings fixed/rechecked; frontend final gates pass | No invented generic closure; source catch-up controls open |
| C4 dated projections | Failed publication disappears, or full rebuild overwrites acknowledged newer data | Reporting queue/worker/four projectors, V134; operations coherent readiness guards | Focused queue/readiness tests; shared domain advisory locks and controlled rebuild race regression; independent recheck clear | Complete backend suite passes; live generation/latency evidence open |
| A3 inventory | Stock header advances before details; missing member capture looks complete | Ingestion: bounded stock/waste parent publication, V136, retained native fixtures | Initial159 tests found one real precision-idempotency defect; scale4 equality fixed with regression, independent rechecks clear | All12 parent-publication cases passed first full run; withdrawals and historical repair unapproved |
| C5 projection signals | Receipt queue has no metrics; monitor cannot report projection failures | Operations: receipt read snapshot/meters, optional existing Pi monitor probe and recovery runbook | Nine metric tests and26 Python fixture tests pass; independent security review clear | Disabled unless explicitly configured; real delivery/acknowledgement open |
| C6 app crash | DB kill does not establish application-process recovery | Operations: isolated child JVM test/bootstrap using actual app and owned database | Actual committed pending work → forcible child kill → matching app restart and authorized query parity; one PG16 test pass, independent clear | Local evidence retained; no production process involved |
| A4 product scope | Arrival date silently misattributes delayed product report | Reporting: raw-retaining fail-closed Lightspeed product webhook; no guessed parser scope | Retained sample has no date/site scope; focused raw/hash/auth/no-publication regressions, independent static review clear | 139 focused tests pass; real source scope required to re-enable |
| D integration | Slice passes miss shared regressions | Coordinator: exact combined diff, required gates, atomic local commits | Backend test/Spotless, frontend gates, docs/comment checks, independent final review | Backend2561 tests/0 failures/8 gated skips and Spotless pass; frontend946/build/5 browser checks pass; fresh independent combined code/evidence review clear; local verification only |
| E operational acceptance | Passing tests do not prove trustworthy unattended service | Owner/operator authorize concrete release/restore/alert/control operations | Nine-gate matrix, exact version, independent controls, measured recovery and four real weeks | Awaiting evidence, decisions, explicit operations and elapsed time |

Prevention precedes historical cleanup. No current repair population has been inferred from old counts. Local migrations are reserved sequentially and must be checked against refreshed main before publication. Existing issue references and approved owner decisions are recorded in the dependencies and evidence index.

## Reopened review loop — 4 December 2026

Revalidated clean candidate `ce2a4b96e1f8abf4791089d10bc9fca93eac24d3`; refreshed
main remains `40a301ba`, with no concurrent main migration collision (candidate
V131–V136). Fetch initially failed sandbox DNS, then succeeded with escalation.
Prior reviews and passes remain historical evidence; the four new findings reopen
local acceptance. No publication or operational action is authorized.

| Slice | Exclusive implementation owner | Acceptance / status |
| --- | --- | --- |
| R1 CTB scopes and retained recovery | fresh Sol `ctb_scopes`: CTB/diagnostic code and tests | Actual multi-date runner failures retain bounded typed dataset/date/classification/raw references; retained recovery implemented and reviewed; 175/176 combined focused tests then corrected 75/75 affected rerun pass |
| R2 Issuance and retained access | fresh Sol `issuance`: report backend/UI/demo/tests | Same identity requires reasoned linkage under concurrency; frozen access survives live failures and rechecks current permissions; source correction preserves original; focused tests and review pass; local commit `7752b2fd` |
| R3 Projection isolation | fresh Sol `projection`: listeners and projection tests | Dated listeners honor scheduler control; repeat controlled retries/rebuild races; verify separate receipt refresh/ack crash boundary; focused tests and review pass; production startup default preserved |
| R4 Integration/evidence | coordinator | Correct receipt transaction documentation; inspect diffs/artifacts, serialize Gradle, verify combined hashes, fresh read-only Sol review, reconcile all nine gates |

Receipt refresh is atomic across its three views but **not** with queue acknowledgement.
Both methods use `REQUIRES_NEW`; the inner refresh commits before the outer
acknowledgement. Dated publication/acknowledgement do share one transaction.

R1/R3 inspection also confirmed a supported-recovery gap: internal publishers can
retry a retained manifest, but no maintained operator could invoke that retry after
a restart. CTB agent owns exact revenue-capture preview/apply; projection agent
owns inventory parent-capture reconstruction/preview/apply. Only existing complete
retained captures qualify. Ordering, missing-member and semantic holds remain in
force; no historical repair, source fetch or inferred withdrawal is authorized.
Coordinator owns additive typed diagnostic display in connector history.

### Frozen reopened candidate

Source `c6a9efb40d21a0361be9b7d554140fb7f84c0eca` includes the issuance commit and bounded CTB recovery,
typed durable failure scopes, shared diagnostic display and deterministic scheduler
isolation. Inventory focused69 tests pass. CTB combined176 tests exposed one new
precision-test expectation error; corrected affected75 tests pass. The original
five no-cause confidentiality assertions are unchanged and pass. Independent review
found and verified fixes for revenue exact-decimal comparison and actual byte-length
preflight. Full backend run passed2599 tests, zero failures/errors,8 documented gated skips
and Spotless in11m12s. All490 XML reports retained and independently parsed by
the coordinator;2483 source hashes unchanged. All Gradle processes for this task
have finished. Final independent Sol review verified all hashes/XML and cleared local blockers.
Coordinator concurs: AWAITING OPERATIONAL ACCEPTANCE; all nine gates remain open.
