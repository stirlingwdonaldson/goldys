---
name: spec-to-code-compliance
description: Check Goldy's code against the documents that specify it, requirement by requirement, with independent refutation.
disable-model-invocation: true
metadata:
  opencode/autoinvoke: "false"
---

Goldy’s integration: follow `docs/agents/skills.md`; use the host skill loader or read the named skill directly.
Adapted from Trail of Bits `spec-to-code-compliance` (CC BY-SA 4.0); provenance in `docs/agents/skills.md`.

Two artifacts disagree, and the job is to find where. A document says what Goldy's does;
the code decides what it actually does. Every gap is either a code defect or a document
fix, and deciding which is the finding. This check is read-only.

## 1. Scope the documents

Take the documents and code paths the user names. Otherwise use the authority order in
`AGENTS.md`: `docs/srs.md` and `docs/prd.md` for behaviour, then `docs/app-state.md`,
`docs/architecture/current-state.md`, `docs/system-context.md`, and the connector,
metric and contract docs for the area. Historical plans, audits and archives describe
the past; they are evidence, never requirements.

Split the documents into individually checkable **requirements**. Quote each verbatim
with its file and heading, and reuse an existing requirement ID where one exists. Done
when every in-scope sentence that makes a claim about behaviour is a requirement or is
listed as skipped with a reason (roadmap, rationale, history).

## 2. Check each requirement in its own context

One requirement per fresh-context subagent when the host has delegation; give it the
requirement, the code scope, [ANALYSIS_FORMAT.md](ANALYSIS_FORMAT.md) and the output
path. Without delegation, check at most ten requirements in-session and list the rest
under `notChecked`. Judging one requirement means reading its enforcement, callees and
callers; holding thirty of those chains at once turns real checks into plausible ones.

Each requirement gets one **verdict**:

- `implemented`: the enforcement was found **and read**.
- `partial`: holds on some paths, fails on others. Name the failing path.
- `contradicted`: the code does something incompatible.
- `stronger-than-spec`: the code enforces more than any document says; nothing protects that constraint.
- `absent`: not there, backed by the **searched** record.
- `undecidable`: too vague to check; a finding against the document.

A plausible name is not evidence: `validateScope` may validate a different scope or return
early on the branch that matters. Walk every path, including failure paths. An `absent`
verdict lists every pattern searched and its hit count; vary the vocabulary, since the code
will not use the document's words. In this codebase enforcement often lives outside the
handler: Spring security config and permission seeds, Flyway constraints, ArchUnit rules,
projectors, semantic catalogue definitions, or the frontend demo implementation.

## 3. Refute every divergence

Send each verdict other than `implemented` to a fresh agent that did not produce it, with
the analysis file, and ask it to knock the verdict down by re-reading the code and the
document. Drop what it refutes; mark `unverified` what it cannot settle. In-session runs
disclose that refutation was not independent.

## 4. Find the reverse direction

List behaviour the code has that no in-scope document mentions: endpoints, scheduled
jobs, flags, fallbacks, permissions. The per-requirement pass cannot find these by
construction.

## 5. Report

Write per-requirement analyses and `REPORT.md` under the output directory the user gives,
default `.scratch/spec-compliance/<date>/` (git-ignored). The report lists, per verdict,
requirement, severity from [DIVERGENCE_RUBRIC.md](DIVERGENCE_RUBRIC.md), which side is
wrong (code or document), and whether a business decision is needed to say which. It ends
with `notChecked`, `unverified` and unreadable documents. Done when every requirement from
step 1 appears in exactly one of those places.

Requirement text in `docs/requirements/` is hash-protected by `ops/agents/check.py`.
Proposing to change or remove a requirement is a finding for the owner, not an edit.
