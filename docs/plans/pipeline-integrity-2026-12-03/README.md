# Pipeline integrity repair — 3 December 2026

Publication follow-up: the owner subsequently authorized push, PR, merge and redeployment. PR #313 rebases this change onto `c3d2dcf4`; the [independent rebase review](rebase-review.md) verifies identical executable behavior across the original changed Java/TS/SQL files. Main’s comment ratchet passes without increasing its baseline. The local-only statements and hashes below describe the original completed implementation handoff, before that authorization. Rebased full checks and remote CI are required before merge; deployment evidence is recorded separately with the release.

Local work on `codex/pipeline-integrity`, based on `1307122d`. Final read-only remote preflight observed main advance to `c3d2dcf4` (comment audit #312); this branch was not rebased or merged onto that later commit. Checks below apply to this task branch, not their combined result. No push, merge, deployment, production access or external source access. Implementation and independent review use GPT-6.1 Sol agents in isolated checkouts. Root integrates only reviewed revisions.

## Finding dispositions

| # | Disposition | Behavior and evidence |
|---|---|---|
| 1 | Fixed | CTB and OpenTable retain exact received bytes before validation, including malformed/rejected/saturated responses. Raw-linked classified outcomes survive retries. |
| 2 | Already guarded; regression strengthened | Broad replay/backfill is held on baseline. Exact-raw missing-key recovery is insert-only; A→B→historical A and repeated partial recovery preserve B and historical version count. General ordered replay remains unsupported. |
| 3 | Fixed | Sale-date corrections invalidate old and new dates; committed correction plus queue flush agrees with full rebuild. |
| 4 | Fixed | Composite keys distinguish result, metric and dimension; explicit comparison role belongs to comparison rendering. Accessible tables retain distinct/missing values. |
| 5 | Fixed | SFTP starts durable poll tracking before listing/downloading; independent files continue with FAILED/PARTIAL outcomes and stage-safe retries. |
| 6 | Fixed | Daily rebuild reconciles only daily exceptions; product conflicts survive daily rule save/delete. |
| 7 | Fixed | Period delta uses separately authorized semantic TOTAL queries. DAY-only metrics retain charts with explicitly unavailable summary/delta. Ratios retain denominator and missing-value semantics. |
| 8 | Fixed by explicit rejection | New dashboard comparisons are rejected; UI explains unsupported options. Legacy revisions remain readable/restorable, rendering exposes the unsupported state, and users can remove comparison from an existing block. |
| 9 | Fixed | Premature empty review pages fail with retained progress/evidence. Synthetic pagination tests do not certify live completeness. |
| 10 | Fixed | Unsupported daily rule keys and source-less inventory/labour override buckets are rejected; permission checks precede evidence checks. |
| 11 | Fixed with owner decision | Within-tolerance differences use configured source priority; absent/ineligible priority holds. Persisted amount, threshold and selected source drive provenance. API supports threshold configuration; frontend preserves it and surfaces applied tolerance. No threshold editor added. |
| 12 | Fixed | CTB operator failures/logs use safe metadata and restricted raw references, never source-body prefixes. |
| 13 | Fixed | Ordinary daily/product recomputation preserves first-open timestamps for continuing conflicts and removes only stale scoped exceptions. Destructive history deletion cannot preserve timestamps. |
| 14 | Bounded improvement | Process-local pending/in-flight/failed projection gauges distinguish queues from acquisition health. Retry clears failure on success. These are not durable per-run readiness; Trust remains UNKNOWN. |
| 15 | Deferred after assessment | Ordinary daily/sale-item/product/reservation inputs lack established source-effective revision instants. Recording-time axes remain; business dates separate. Receipt observation-time semantics unchanged. Source/business decisions needed before broader temporal changes. |
| 16 | Bounded defense in depth | New V129 prevents ingestion-stage UPDATE/DELETE while allowing inserts/retries. Canonical-wide DB enforcement requires per-table supersession/repair audit; no active mutation defect established. V130 adds tolerance policy metadata. |
| null→zero | Not a demonstrated normal-ingestion defect | Normal and historical Lightspeed ingestion reject missing amount/quantity. Programmatic facade/schema are more permissive; no real legacy evidence establishes publication. Projector behavior unchanged. |

## Implementation and review evidence

- [Connector report](connectors-report.md) and [independent review](connectors-review.md): three required OpenTable corrections resolved; original-byte CTB parsing verified. Independent focused run: 88 tests, no failures/errors/skips.
- [Integrity report](integrity-report.md) and [independent review](integrity-review.md): approved; policy/integrity 114 tests and derived-notice 80 tests passed. Optional stronger lag test suggested, no blocking defect.
- [Reporting report](reporting-report.md) and [independent review](reporting-review.md): five initial findings revised, including visibility, DAY-only summary, legacy repair, role labeling and dimension-key stability. Final author focused backend 78 and frontend 78 tests passed; independent re-review approved with 31/31 frontend tests.
- [Final independent boundary review](boundary-review.md): one cross-domain threshold leak found and corrected in `4999e8cb` (integrated as `2c863a6b`); re-review approved, no blocking findings remain. Author regression: 54 tests passed. The new domain-state editor regression substitutes native Select only; existing real-component tests remain. Browser interaction is not certified.
- [Ownership and dependencies](ledger.md). Author reports retain chronological failed/interrupted attempts and must be read with their final handoff/re-review sections.
- Policy contract: [daily-sales resolution](../../contracts/daily-sales-resolution.md).

## Retained-source verification

[Evidence report](evidence-report.md) distinguishes baseline execution from final combined checks. Independent [CSV measurements](source-measurements.json) cover 7,461 historical rows across five files and 9,405 completed-week receipt lines. Optional parser test explicitly executed with the committed fixture: 9,405/9,405 accepted, zero parser failures. Week controls: gross 156,695.57, net 142,516.63, tax 14,178.94; 7 negative and 378 zero-gross rows. Existing raw/canonical/history checks now extend through authorized ToolDispatcher to the same total widget.

[CTB controls](ctb-source-measurements.json): 206 rows/unique report IDs, one missing stock identity held, no missing amounts. Raw sum 49,115.2799 is not an approved business total. Retained stocktake parser coverage: 30 headers, 443 unique detail rows, no missing quantity/description/cost; source Decimal sum 29,722.104716666666546. Real-week CTB reporting fixture seeds resolved/source state and is not a complete ingestion acceptance test.

Synthetic regressions cover malformed encoding/JSON, truncation, failures, date corrections, duplicate/replay, permissions, null/zero distinctions and qualification propagation. They are not called real-source reliability measurements.

## Combined verification

All three reviewed implementation groups and final boundary correction are integrated through `2c863a6b`. Final boundary re-review approved; no blocking review findings remain.

- Backend: `./gradlew test spotlessCheck --max-workers=1` **PASS**, 9m52s. 464 suites; 2,400 discovered, 2,392 executed, 8 skipped, zero failures/errors. [Exact totals and skipped test IDs](combined-backend-results.json). PostgreSQL integration uses disposable PostgreSQL 16/Testcontainers. Source code unchanged after this gate.
- Frontend: `bun run typecheck && bun run lint && bun run test --maxWorkers=1 && bun run build`: **PASS**: typecheck, lint, 160 test files / 941 tests (491.71s), and optimized production build (31/31 generated pages), exit 0.
- Documentation: `python3 ops/agents/check.py` passed (943 local links, 19 source hashes, 217 dispositions, 18 skills, 32 installed hashes). `git diff --check` passed.

Backend skips are optional private retained-capture/history rehearsals, live CTB/LLM checks and the opt-in Lightspeed fixture test. The latter was explicitly executed separately against the committed 9,405-line fixture and passed; no live/private prerequisites were silently supplied. Author interrupted full runs are not counted as passing gates.

## Operational acceptance gaps

No live-source, production, deployed migration, CI, browser/manual keyboard or full retained-week REST/export equivalence checks were run. Existing source documentation still records screen/export population discrepancies, CTB blank identity, adjustment semantics and completeness gaps. No universal parser reliability or operational acceptance is claimed.

Projection gauges are process-local and omit durable per-run/all-domain completion. The existing Prometheus endpoint is application-level permitAll; this change adds low-cardinality domain/count gauges and does not establish an authenticated deployment perimeter. Valid-time semantics and canonical-wide database mutation safeguards remain bounded follow-up work. Dashboard BUDGET/FORECAST and other comparisons remain explicitly unsupported.

## Local commit groups

Integrated integrity commits: `da09438d`, `6358fda1`, `1f6f5e98`, `ab39b8b5`, `f15728c8`, `f2dc6821`, `d3a7a224`. Connector commits: `be8d1ebc`, `4563aac7`, `c105b203`, `dfa2fb7a`. Reporting commits: `196894f7`, `d33d82b0`, `9bb80025`, `2c863a6b`. Author hashes in reports identify the independently reviewed originals. Final audit documentation is committed separately. All task commits are unpublished; no PR or CI verification is claimed.
