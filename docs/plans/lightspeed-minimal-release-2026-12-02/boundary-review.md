# Minimal Lightspeed release boundary review

Independent read-only dependency assessment, 2 December 2026. Compared the supplied
`origin/main` baseline `d73e5cdf`, Tanda commit `e998ff2e`, and preserved integrated
candidate `a9ec4e63`. This is a release-boundary assessment, not approval to publish,
deploy, retrieve sources or execute recovery. The final minimal diff receives a
separate review; this report does not approve a moving worktree.

## Labour rebuild defect provenance

**Exclude the labour fix and all Tanda changes from this release.** The 50,000-fact
failure is introduced by `e998ff2e`, not present on the supplied main baseline.

On main, `CanonicalLabourQuery.currentLabourForDates` filters the unbounded
`currentLabour()` result. `LabourProjector.recomputeAll()` collects every current
date and projects that complete date set. Tanda commit `e998ff2e` changes the former
to a database query capped at 50,001 rows and throws above 50,000, while retaining
that whole-history projector invocation. Consequently, more than 50,000 current
facts across otherwise ordinary days can fail a rebuild. The transaction prevents
the initial resolved-row deletion from becoming a committed empty projection.

The integrated candidate fixes this by keyset-paging dates and projecting one day
at a time (`a88a1f46`). That fix depends on the Tanda-introduced query boundary; it
has no Lightspeed operator dependency. Keeping main's labour files unchanged
avoids introducing this regression. Main's unbounded rebuild remains a separate
pre-existing resource concern, not a reason to import Tanda or its corrective fix.

Inspected: `CanonicalLabourQuery`, `CanonicalLabourEntryRepository`, and
`LabourProjector` at all relevant revisions; the Tanda commit and candidate diff.

## Operator delivery and invocation

**The operator is a standalone browser-console asset; an application image rebuild
does not distribute it.** Production Compose gives the frontend build context
`./frontend` and backend context `./backend`. The frontend image copies only its
context into the build, then `.next/standalone`, `.next/static` and `public` into
runtime. The backend build copies `src` and packages a jar. The operator lives at
`ops/recovery/lightspeed-history-20261126/browser-recovery.js`, outside both build
contexts. Searches found its references only in ops tests/documentation, not a
frontend import, public asset, application route, package script or CI packaging
step. There is no runtime dependency on a frontend bundle change.

The script is a self-contained IIFE, with embedded thirteen-file hash/row controls
and no imports. Loading installs `window.goldysHistoryRecovery` and performs no
HTTP requests. A later explicit `await goldysHistoryRecovery.run('MISSING')`
opens file selection and executes one mode. `CORRECTIONS` needs a separate explicit
invocation/approval. Requests target existing main's manifest-preview/apply
endpoints, use same-origin session cookies and `X-XSRF-TOKEN`, and expect the
existing `goldys-history-20261126-v2` contract. The application permission boundary
remains the existing `connectors:WRITE` grant.

The integrated runbook describes invocation but only says to load the tool.
For a concrete delivery instruction, the minimal runbook should identify the
reviewed repository revision/file as the artifact, require its hash to be recorded,
and explain copying that file into DevTools Console or a local Sources snippet in
the authenticated owner page at `https://platform.swd.sh`, then separately invoke
the chosen mode. It should state that no application deployment publishes this
file and retain deployed backend compatibility and operational approval gates.
This review loaded nothing in a browser and performed no recovery invocation.

## Minimal changed-file dependencies

The reviewed upstream operator behavior has four changed files:

| File | Required purpose |
| --- | --- |
| `ops/recovery/lightspeed-history-20261126/browser-recovery.js` | Explicit mode, bounded execution, receipt preservation and unknown-outcome holds. |
| `ops/recovery/lightspeed-history-20261126/browser-recovery.test.js` | Mocked behavior coverage; directly reads the operator and already-main manifest. |
| `docs/operations/lightspeed-history-recovery.md` | Invocation, limits, evidence handling and authorization/stop gates. |
| `ops/recovery/lightspeed-history-20261126/README.md` | Corrects obsolete endpoint guidance and links the current operator contract. |

No backend source, schema migration, application configuration, `.env.example`,
frontend source, frontend browser test or Tanda documentation is required. The
manifest, controller, application service, recovery implementation, receipt and
compensation implementation, and receipt-discovery procedure already exist on
main and are unchanged between main and `a9ec4e63`.

One documentation link needs deliberate reduction: the integrated runbook links
`docs/plans/incomplete-data-2026-12-02/next-phase.md`, absent on main. Preserve its
relevant W1 gates in the runbook or point to already-main rehearsal/approval
instructions; importing the programme plan and its linked evidence tree would
expand the release without a runtime need. All other new runbook links point to
already-main files, including the lost-response receipt-discovery section.
Release-specific review/verification notes are reasonable additions; they are not
operator runtime dependencies. The integrated app-state and current-state edits
mix in Tanda and should not be copied wholesale.

## Checks and limits

Read project/agent review guidance, backend invariants, the relevant current-state
section, packaging files, operator/tests/runbooks and existing HTTP/backend
contracts. Used revision/file diffs and focused reference searches. No application
files were edited by this assessment, and no test suite was executed; the parent
owns verification of the final selected diff.

Not checked: real-browser delivery, session/file picker/download/storage behavior,
deployed binary/configuration or proxy budgets, private originals/baselines,
source access, database state or production. No environment or credential file was
read; no source retrieval, recovery, production operation, push, merge, deployment,
external communication or recursive delegation occurred. A software-only release
does not establish population completeness or authorize operational recovery.
