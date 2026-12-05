# Data-integrity fixes — local handoff

Baseline: `55340c6134a0bd4aa27f42d4a3f0cb4edd365a52`, refreshed from `origin/main`.
The five findings were code-path defects from a static review, not confirmed production incidents.
This work does not authorize deployment, source collection or historical recovery.

## Behavior and architecture

- **Payments (F1/F2):** ordinary publication accepts missing and identical facts but refuses
  differing facts, including metadata. Retained original payment deliveries without a successful
  canonical publication stage qualify payment reads and appear in bounded recovery. Each push
  creates one run and one raw record, so completion identifies an individual attempt independently
  of the existing content-hash rejection/resolution records. Explicit recovery commits missing
  facts, resolved projections, hold resolution and the original completion stage together.
  Failed correction proposals do not become independent pending-original qualifications.
- **Weekly wastage (F3):** daily rates require known costs and supported sales; weekly rates
  require seven matching observed dates and a positive denominator. Known monetary subtotals
  and genuine zeros remain available. Notices explain missing operands. Calculation version v2
  distinguishes newly prepared results; issued snapshots remain immutable and corrections link
  new versions.
- **CTB recipe links (F4):** stable explicit totals, actual page cardinality, valid identities
  and uniqueness are checked before publication. Failed captures retain fetched pages and leave
  prior current links intact. Neither the page ceiling nor absence/deletion policy changes.
- **Dashboard purchases (F5):** scope and notices survive backend mapping, the typed frontend
  contract and demo implementation. The existing live JSON adapter preserves the added fields.
  Shared StatCard qualification controls present incomplete observations with their scope;
  null, zero and empty-state behavior remain distinct.

The payment design deepens the existing payment issue module instead of adding a generic
publication framework. Three fresh Sol designs compared a new batch facade, explicit per-raw
receipt lifecycle and derived pending-original state. The selected interface preserves ordinary
row transactions and bounded recovery. Raw retention remains independently durable.

Depth and leverage come from sharing attempt eligibility and qualification rules across delivery,
recovery and startup-visible reads. Locality keeps those rules beside existing holds. The deletion
test is substantive: removing this behavior redistributes crash and resolution obligations across
callers. PostgreSQL is a local-substitutable dependency; parsing is in-process. The existing
connector, permission and resolved-read seams remain intact.

## Verification

Fresh-context code reviewers
approved the reporting, CTB, payment and dashboard diffs without actionable findings. Reviewers
inspected code and tests; they did not execute tests or operate production.

Final integrated backend verification succeeded in 19m 14s: **2,671 tests across 497 suites;
2,663 passed, 8 skipped, 0 failures, 0 errors**. Spotless passed. Skips cover live source/model
checks and optional retained/full-history rehearsals; no live access was enabled. The final
frontend tree passed typecheck, lint, **968 tests across 166 files**, and build (31 routes).
Documentation checks passed: 1,116 local link targets, 19 source hashes, 217 requirement
dispositions, 19 skills and 32 installed hashes. `git diff --check` passed.

Final backend command (disk-backed TMPDIR/JAVA_TOOL_OPTIONS; both model eval flags false):

```sh
./gradlew test spotlessCheck --max-workers=1 --no-configuration-cache \
  -I /srv/ai/projects/goldys/.worktrees/integrity-verification/bounded-tests.gradle
```

Local verification log: `/srv/ai/projects/goldys/.worktrees/integrity-verification/backend-bounded.log`.
The init script contains only the resource controls described below.

Observed slice checks before integration:

| Slice | Local verification |
| --- | --- |
| F1/F2 | 101 focused tests across 14 suites passed, including PostgreSQL recovery, application/database crash and projection serialization. A final 62-test validation/architecture run passed after adding startup PARTIAL/RUN_INTERRUPTED assertions. Spotless and documentation checks passed. |
| F3 | 136 weekly-report tests passed, including PostgreSQL issuance, linked correction and permission rechecks. Spotless passed. |
| F4 | 77 connector/client/parser/retained-evidence tests passed, including PostgreSQL prior-link preservation and retained failed pages. Spotless passed. |
| F5 | 13 backend service/controller tests and Spotless passed. Frontend typecheck, lint, all 166 test files / 968 tests and production build (31 routes) passed sequentially on the final frontend tree. Full tests used `--maxWorkers=2 --testTimeout=15000` and disk-backed TMPDIR. |

The first full backend run discovered an outdated real-week ratio expectation: its retained fixture
has six waste dates, so classification changes cannot support a seven-day rate. A reviewed test
correction asserts the missing Saturday operand and preserves exact monetary subtotals.
The other failure exposed pre-existing history-test isolation: a prior fixture could leave
resolved sale-item rows after its canonical rows were truncated. Explicitly draining that
fixture reproduced the same failure. A reviewed test-only cleanup now resets the matching
projection and queue too; the stronger reproduction plus cleanup passed 62 focused tests.
No compensation assertions or production behavior were changed.

Required commands: backend `./gradlew test spotlessCheck --max-workers=2`; frontend
`bun run typecheck`, `bun run lint`, `bun run test --maxWorkers=2 --testTimeout=15000`,
then `bun run build`. Live conversational and invoice PDF model evaluations were disabled.
Documentation: `python3 ops/agents/check.py` and `git diff --check`.

Test scratch was redirected to disk-backed storage after the shared `/tmp` user quota blocked
compilation and temporary-file creation. No unrelated files were deleted. Earlier resource-failed
runs are not counted as passing checks. A subsequent full backend attempt was terminated
with exit 137 before completion. The final retry used a temporary Gradle init script with
one test worker, 1 GB heap, recycling after 40 classes and a four-context Spring cache;
repository and production configuration were unchanged.

## Local commits and checkouts

All checkouts are under `/srv/ai/projects/goldys/.worktrees/`. The integration branch is
`codex/data-integrity-integration` in `integrity-integration`.

| Slice | Implementation checkout | Source commit | Integration commit |
| --- | --- | --- | --- |
| F1/F2 | `integrity-payments` | `ef0a20da` | `0ea264f6` |
| F3 | `integrity-reporting` | `64833858` | `08145eca` |
| F4 | `integrity-ctb` | `bf3c2bbf` | `9846629e` |
| F5 | `integrity-dashboard` | `7bd09c19` | `c6aaf694` |

Reporting fixture followup: source `20eba87e`, integration `4a0e8dec`.
History-test isolation followup: source `d65045a1`, integration `e99258f1`.

Implementation drafts remained local; no tracker issues or PRs were published.

## Limits and operational considerations

- Payment source revision authority remains unproven. Safe containment also refuses otherwise
  legitimate changing facts; automatic correction and historical replay remain disabled.
- A crash after the last ordinary row commits but before the completion stage leaves a conservative
  pending qualification until explicit verified retry. Older originals without completion evidence
  may likewise become visible as pending; this work executes no recovery.
- Pending attempts have unknown date scope and qualify every queried payment period. Derivation
  depends on the existing one-original-per-push-run invariant. Query performance at production
  history scale was not benchmarked.
- No authorized retained sale-to-recipe endpoint sample was available. CTB checks enforce the
  documented contract and fixture regressions; they do not establish live-envelope completeness.
- Local checks do not establish source population completeness, financial-policy acceptance,
  browser behavior, operational acceptance or deployed behavior.
- No real environment files, credentials, production Compose operations, production-data writes,
  live source collection, historical replay, issues, pushes, merges or deployments were performed.
