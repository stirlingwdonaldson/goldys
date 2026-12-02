# Local next-phase implementation — 2 December 2026

> Superseded evidence and release decision: see [release readiness](release-readiness.md)
> and the [final lineage handoff](lineage-evidence/README.md), observed 2 December
> 2026 at 17:00–17:13 Melbourne. Retained originals are sufficient for continued
> local preparation: no replacement original export is justified. Large Lightspeed
> recovery occurred only in rehearsals. The release review below supplements the
> original implementation results; it does not authorize recovery.


This is the current continuation of the [next-phase proposal](next-phase.md), based on PR 293
(`d73e5cdf`). It supersedes implementation-status statements in that proposal and the historical
[programme handoff](programme-handoff.md), but does not supersede their source, business or recovery
holds. Historical audit inputs retain their original bytes. All changes described here are local;
no push, PR publication, merge, deployment, production recovery, new source retrieval or private
export was performed. This document grants none of those permissions.

## Completed independent outcomes

- [Thirteen-file control dossier](control-dossier.md): every approved hash/window, date basis,
  observed coverage and named missing control is recorded in reproducible JSON. All scopes remain
  held. Unknown inception, 206 headline absences, absent export dates and populated-but-incomplete
  months remain explicit; same-input totals and CTB POS echoes are not independent controls.
- [Browser recovery tool](../../../ops/recovery/lightspeed-history-20261126/browser-recovery.js):
  explicit single mode; v2 preview/result validation; bounded requests, files, responses and journals;
  durable intent/receipt retention; fresh verification and safe stopping. Unknown outcomes block the
  same file/mode across reloads until a reconciliation acknowledgement names the original run/digest.
  The acknowledgement is an operator assertion, not server proof or permission to recover.
- [Owner-session procedure](../../../ops/audits/reporting-acceptance-20261202/README.md) and
  [private evidence template](../../../ops/audits/reporting-acceptance-20261202/evidence-template.json):
  rankings, actual observations and weekly reports, including export snapshot differences. The
  weekly browser fixtures now supply the separate actual-observation contract introduced by PR 293.
- [Retained OpenTable/recipe assessment](retained-evidence.md): later OpenTable receipts have no
  matching retained run/page/parser/canonical parity package. All 674 latest complete recipe
  compositions already have exact three-record canonical lineage; no replay is justified.
- [Invoice relationship repair design and test matrix](invoice-repair-design.md): bounded to the
  existing preview and relationship-only successors; no repair mutation or speculative PDF parser.

## Guarded Tanda publication

The connector now allocates a durable capture generation before requests, binds immutable raw
pages to that capture start/run/request/hash, and reconstructs inputs from retained bytes at the
publication boundary. V128 adds nullable source/team ordering metadata to canonical rows and
capture/page/member receipts. One installation-wide transaction lock serializes publication;
facts, exact published membership and old/new-date projections commit together. Direct unreceipted
Tanda writes reject. Native team IDs remain separate from labels, with bounded global collision
and metadata-ordering checks because reporting still groups labels.

Stale/equal-conflicting revisions, incomplete pages, unproven absence/empty results, legacy
unordered facts and ambiguous team identity hold the whole capture. The original raw pages and
previous published facts remain. A later capture generation cannot replace missing source ordering;
old retained pages cannot acquire new ordering by being attached to a new receipt. Capture bytes,
rows, pages, queries, projection rows and transaction/statement/lock time are bounded.

**Rollout consequence:** ordinary refresh may remain held on current pre-V128 data or after a
legitimate deletion, including otherwise valid corrections in the same capture. No bootstrap,
deletion inference or source-history replay is included. Review this loss of refresh before any
rollout. The [Tanda contract](../../connectors/tanda.md) describes the publication switch, legacy
behavior and rollback/compensation constraints. Additive schema compatibility does not make the
old unsafe writer a safe rollback while ingestion runs.

## Verification and independent review

The operator suite passes 45 mocked behavioral tests. A separate GPT-6.1 Sol reviewer found two
required defects: unknown-outcome replay without reconciliation and zero-change verification that
ignored state-digest drift. Both were fixed, regression-tested and independently re-reviewed with
no remaining required finding. The reviewer found no actionable reporting preparation/fixture
issue. Browser storage, downloads and HTTP behavior in the operator suite are mocked; multi-browser
coordination and deployed limits are not established. Use one operator tab and retain journals.

A second independent GPT-6.1 Sol reviewer required stronger capture-start binding for old raw pages,
installation-wide team label/order checks (including legacy null identities and previously unseen
shifts), and bounded date-specific projection reads. These fixes and their regressions were
re-reviewed with final **APPROVE**, no remaining actionable finding. Reviewers inspected code and
tests but did not execute builds/databases or inspect production/vendor/private data. Integrated
backend execution completed on the integrated Tanda commit `e998ff2e`:

- Java 25 / Gradle 9.5.0 `test spotlessCheck` passed in 8m 5s, using PostgreSQL 16
  Testcontainers, a sanitized environment and disabled source runners. JUnit XML records
  455 suites, 2,284 tests: **2,276 passed, 8 skipped, zero failures/errors**.
- The eight gated skips were conversational live-LLM evaluation, invoice-PDF live-LLM evaluation,
  two CTB live-recipe access cases, retained Lightspeed CSV measurement, full private Lightspeed
  recovery rehearsal, retained CTB capture rehearsal and retained sanitized-waste rehearsal.
  Required live credentials/external access or separately authorized private inputs were not
  supplied. This task did not enable them or replace PostgreSQL with an in-memory database.
- The final focused Tanda/migration/architecture/projection run passed **109 tests**, no skips or
  failures. Earlier iteration failures were a constructor caller left behind by the new dependency,
  two fixture expectations (missing-page/run error order and the valid concurrent publication
  winner's population), and a Spotless configuration-cache tooling error. Caller/expectations were
  corrected; `--no-configuration-cache` resolved the tooling failure. Final behavioral checks
  still require newer information to survive, atomic rollback and no invented absence authority.
- Full-run command from `backend/`: sanitized `env -i`, JDK at
  `/home/stiring/.local/opt/jdk-25`, existing Gradle cache, and
  `SPRING_CONFIG_ADDITIONAL_LOCATION=file:/tmp/tanda-guard-test.properties`, followed by
  `./gradlew --offline --no-daemon --no-configuration-cache --max-workers=2 test spotlessCheck`.
  The properties file contains synthetic test overrides disabling scheduled/source/replay runners,
  not production configuration. Tool escalation allowed cache/Docker access only. Log:
  `/tmp/goldys-next-phase-backend-full.log`; JUnit XML: `backend/build/test-results/test/`.

Frontend typecheck, lint, all 158 files / 931 unit tests and build passed with Bun. The isolated
ranking/actual-observation demo check passed; six applicable weekly browser cases passed across the
full and focused reruns, and one retained-private-week case was skipped. Initial weekly failures
were stale fixtures for PR 293; temporary-directory and sandbox server-start failures were resolved
without weakening assertions. Exact commands, local artifacts and limitations are in
[local reporting verification](../../../ops/audits/reporting-acceptance-20261202/local-verification.md).
These results are synthetic/local, not authenticated production acceptance.

The dossier's six new offline tests and fourteen existing inventory tests pass; exact regeneration
passes. Integration caught changes to the two live recovery procedure documents: only those new
input-lock hashes and the derived assessment digest were repinned after review. Historical input
hashes and coverage findings are unchanged. Static documentation/requirements/skill checks and
whitespace checks pass (817 local links, 19 preserved source hashes, 217 dispositions, 18 project
skills and 32 installed skill hashes at final documentation verification; eight explicit heading
links also checked). All six agent-checker regression tests pass. Ripwire found no incompatible operator contract change; the review fix had
two minor short-horizon churn notices and no gating quality regression. Static checks do not prove
runtime behavior, remote links or host skill registration.

The separate committed Tanda delta scan is **not green**: Ripwire returned exit 2 with 58 findings,
17 gating (one fixture complexity, eight duplication, four new-clone, four class-length findings).
The Sol reviewer inspected these and required no further cleanup: forwarding/copying/equality and
bounded-read similarities have distinct domain contracts; reported unreachable entries use Spring
or JUnit discovery or are directly called. Real added structural debt remains: fixture `capture`
complexity 27, `validateTanda` 35, `verifyAndPublish` 32 and larger service/test classes. The explicit
fail-closed checks and regression matrix account for that growth; future private validation-phase
helpers may improve maintenance. No thresholds or assertions were weakened and no blanket waiver
was committed. Functional approval does not turn this metric green. The bounded PR-context scan
was truncated structural navigation, not exhaustive caller proof; compilation, full-suite execution
and independent code review provide the substantive integration checks.

## Local commits and checkouts

The integrated review branch is `codex/incomplete-data-next-phase` in
`/tmp/goldys-next-phase`. A fresh fetch still found origin/main at `d73e5cdf`; there
is no new published PR or CI result for these local commits. Production's checkout
was not switched or edited. Keep these local checkouts until a separately approved
publication or durable handoff; `/tmp` artifacts are not an off-VM backup.

| Integrated commit | Outcome |
| --- | --- |
| `c3a1bfbd` | Prior next-phase proposal |
| `8cfa3190` | Reporting procedure/template, local evidence and corrected weekly browser fixtures; restore historical README bytes |
| `4325470d` | Bounded invoice relationship repair design/test matrix |
| `e4679bef` | Locked control dossier and retained OpenTable/recipe assessment |
| `0e672258` | Explicit-mode operator, durable receipts and behavioral tests |
| `f2b217f4` | Reviewed live-runbook input-lock integration |
| `f7e58baf` | Unknown-outcome retry hold and empty-apply verification fixes |
| `e998ff2e` | Reviewed Tanda capture/publication guard, V128 and regressions |

Implementation checkouts remain at `/tmp/goldys-tanda-guard` (`codex/tanda-publication-guard`,
source commit `6842198a`), `/tmp/goldys-lightspeed-safety` (`codex/lightspeed-operator-safety`,
source commit `4f234908`) and `/tmp/goldys-phase-evidence` (`codex/next-phase-evidence`, source
commits `0de0e720`, `c554bdc6`). Integration and operator review fixes are on the integrated
branch; those auxiliary branches are not substitutes for its final state. This handoff is
committed separately after integrated verification.

## Prioritized laptop checklist

1. **Independent Lightspeed controls:** for every 2025 calendar month and 31 December 2023, obtain
   attributable report scope/filters and identity population controls, signed quantity, net/tax/gross
   and adjustments on the sale-closed calendar-date basis. Keep source/report definition, capture
   time, original file hash and residuals. Obtain account/company/site-96181 association and dated
   dataset first/end-use evidence. Obtain contemporary closure/verified-empty evidence for
   28 January and 25 December 2025. Annual agreement or recomputed CSV totals cannot replace these.
2. **Owner reporting session:** separately authorize the bounded read/export procedure, use
   23–29 November 2026, the specified cross-month range and selected partial 2025 history; retain
   request ranges, response/export timestamps, hashes, source/tax basis, comparisons and residuals
   privately. Test existing denied access only with an appropriately restricted session; do not
   change grants. Preserve differing export snapshots during ingestion instead of forcing equality.
3. **Tanda evidence:** obtain documented source revision, deletion/empty-window and pagination
   semantics for rostered shifts, worked timesheet envelopes and teams, plus independently verified
   account/location association. For one completed pay period, obtain approved staff/shift population
   and payroll component controls (wages, breaks, allowances, overtime, leave and oncost treatment).
   Preserve native IDs and effective dates. A new timestamp or current wage is not a historical
   ordering or cost substitute; no new capture is authorized by this checklist.
4. **Only at the next recovery gate:** authorize a fresh bounded private baseline/preview package
   and recovery-specific backup/restore/compensation arrangement. Name original hashes, exact
   windows, MISSING mode, expected holds/changes and deployed resource limits. Reconcile missing-only
   results before seeking separate correction approval. Do not use dated candidate counts as targets.
5. **Later evidence, kept separate:** the finalized lineage review already proves the selected OpenTable 286-ID page
   and one-day projection; only unexamined fields/pages/reviews and external controls remain. Recipe replay is unnecessary for the examined groups.
   Invoice repair needs independent supplier/account/invoice identity and spend controls before
   implementation; inspect the laptop inventory for the anomalous 1989 document first; request that
   specific missing document only if absent, and never correct it by plausibility.
   Stock snapshot membership, 18 July detail page membership, historical costs and reason-preserving publication of the 89 already-retained waste pages
   remain their own gates in the [proposal](next-phase.md#follow-on-gates-retain-w0w10-dependencies).

## Business decisions and production approvals

Business decisions: if upstream company association cannot be obtained, accept or reject the exact
site-96181 qualification for a named scope. After owner report acceptance, decide issued weekly
measures/qualifications, provisional/final status, sign-off and correction/version rules. Payroll
basis, department assignments/weights, valuation and manager grants remain unresolved follow-on
questions; this implementation does not choose them.

Production/publication approvals remain separate: push/PR/merge; V128/application rollout and
rollback plan; authenticated owner reads/private exports; any source retrieval; baseline/rehearsal
private data handling; exact missing-only recovery, subsequent corrections and any compensation.
No prior deployment permission is carried forward. No issue or external message was published.

## Remaining limits

No requested sound VM-local implementation remains blocked. The invoice outcome was deliberately
bounded to design/tests-to-write, and owner execution/source evidence were deliberately left pending;
they are not represented as implemented or accepted. The specific unresolved evidence and approval
gates above, rather than additional local code, prevent progression to those operations.


Independent source completeness, production report acceptance, deployed budgets, full-population
compensation and payroll/accounting acceptance remain unproven. No credentials, real environment
files, private originals or archives were read; no production database or source operation ran.
Source population controls and vendor semantics cannot be supplied by local tests. No actual COGS,
new connector, payroll/PDF parser, department allocation, stock membership repair or historical cost
filling was started. The programme remains incomplete even where local implementation is complete.
