---
name: cleanup-audit
description: Read-only audit for bloat, stale or misleading docs and comments, dead code and odd behaviour, ending in a decision ledger.
disable-model-invocation: true
metadata:
  opencode/autoinvoke: "false"
---

Goldy’s integration: follow `docs/agents/skills.md`; use the host skill loader or read the named skill directly.

The audit finds and proves; it never edits tracked files, files issues or opens PRs.
Fixes come afterwards, one theme per PR, from the findings the owner accepts.

## 1. Split by area

Run each area as its own fresh-context agent when the host can delegate, with this skill,
the area's paths and the ledger format below. Areas and their **lenses**:

| Area | Paths | Lenses |
|---|---|---|
| Agent guidance | `AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, `.claude/rules/`, `.claude/skills/`, `.opencode/`, `docs/agents*` | `writing-for-agents` pruning (sediment, no-ops, duplication, caches of the environment); contradictions between files; references to files, commands or skills that no longer exist |
| Docs | `docs/`, root and package READMEs | `spec-to-code-compliance` on authority docs; one home per fact; each doc's status (current, historical, superseded, orphaned); claims checked against code, config and `package.json`/Gradle |
| Backend | `backend/`, `ops/`, other services | dead code (`ripwire --dead-code` when installed, else caller search); `codebase-design` vocabulary for shallow or tangled modules; `silent-failure-hunter`; `delete-comment` categories for comments |
| Frontend | `frontend/` | `bunx knip@6.48.0` from `frontend/` for unused files, exports and dependencies; live/demo API parity; `silent-failure-hunter`; `delete-comment` categories |

`silent-failure-hunter` is the review persona in `.opencode/agents/silent-failure-hunter.md`.
Optional host specialists (Ripwire `fresh-eyes`, `quality-bar`) may sharpen a lens;
record which ran. Done when each area's agent has returned its ledger rows and its list
of paths not read.

## 2. Record findings in the ledger

Write `.scratch/cleanup-audit/<date>/<area>.md` (git-ignored), one row per finding:

| Field | Content |
|---|---|
| ID | `<area>-<n>` |
| Location | `path:line` or doc heading |
| Kind | stale-doc, misleading-doc, contradiction, duplicate, orphan, dead-code, odd-behaviour, silent-failure, comment, bloat |
| Evidence | what was read or searched, with hit counts; quote the claim and the code that contradicts it |
| Action | delete, rewrite, merge into `<home>`, archive, fix code, or decide |
| Decision | `none`, or the one question only the owner can answer, with both readings |
| Severity | Critical, High, Medium or Low, per the `spec-to-code-compliance` divergence rubric |
| Confidence | high or low, with the reason |

A dead-code claim lists every search tried (symbol, string, reflection, Spring wiring,
routes, tests, scripts, docs). Code reached only by tests or demo data is a finding about
intent, not proof of death.

## 3. Refute

Give each high-impact row (Critical or High, any delete of code or doc, any `fix code`, any `contradiction`)
to a fresh agent that did not write it, asking it to knock the finding down. Drop refuted
rows; mark the rest `verified` or `unverified`.

## 4. Consolidate

Write `.scratch/cleanup-audit/<date>/LEDGER.md`: verified findings grouped into proposed
PR themes (each small enough to review on its own), then the owner decisions, then
`unverified`, then paths not read. Requirement text in `docs/requirements/` is
hash-protected: proposed changes to it are owner decisions.
