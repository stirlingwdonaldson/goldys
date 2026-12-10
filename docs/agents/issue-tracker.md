# Issue tracker

Use the [Goldys project in Linear](https://linear.app/donaldsonblack/project/goldys-1aaa45007d12),
project `P-DON-3`, team `DON` (Donaldsonblack). The owner selected Linear as primary
on 10 December 2026. Prefer connected Linear tools. GitHub hosts code and PRs in
`stirlingwdonaldson/goldys`; migrated issues are historical references, not a parallel
queue. Existing GitHub issues remain open; there is no automatic synchronization.
Consult the project's migration crosswalk when given an old GitHub issue number.

This configuration overrides GitHub-specific tracker/API wording in pinned skills.
Preserve their planning, approval and scope rules. If Linear is unavailable, prepare
analysis in the conversation and report the blocked operation; do not silently
publish to GitHub or create a local shadow tracker.

PRD/SRS stay in the repository. Issues link to requirement IDs and carry outcome
or question, acceptance/evidence, blockers and non-goals. Avoid copied full specs.
PRs are implementation reviews, not a triage request queue. Link implementation
PRs to Linear issues; closing a historical GitHub issue does not complete Linear work.

## Labels and readiness

`ready-for-agent`: bounded work without unresolved human decisions.
`ready-for-human`: a decision or stakeholder/source-access gate; create only when needed.
`needs-triage`: unscoped capability parent. Never mark a blocked proposal ready
merely because a spec was written. `priority:reporting` marks the agreed first area.

Create one issue per approved brief/slice. Read its body and comments before acting;
recheck open Linear issues to avoid duplicates. Migrated open work starts in Backlog;
recheck code/PR evidence before claiming it. Claim by assigning the driving user
when work begins, then use the team's applicable status. Migration alone grants no
assignment, deadline, estimate, acceptance or execution authorization.

Only publish within session authorization. Pushes, merges, deployments and external
notifications need their own authorization. A tracker migration does not grant
source access, production access or account permissions.

## Wayfinding operations

A map is one issue labelled `wayfinder:map`; decision tickets are native sub-issues
labelled `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling` or
`wayfinder:task`. Only `wayfinder:` labels belong on these issues: no readiness or
priority labels. Each decision ticket has only a `## Question` section; the answer
goes in a resolution comment. Implementation issues stay outside the map and use
the `to-tickets` structure, even when blocked by a map decision.

The map has exactly Destination, Notes, Decisions so far, Not yet specified and
Out of scope sections. Do not duplicate open-ticket lists in its body; native
sub-issues are that index. Refer to issues by linked titles in human-facing text.

Use Linear's native parent and blocking relationships. With connected tools,
`save_issue` sets `parentId` for sub-issues and `blockedBy` for blockers. Read existing
relations before changing them; use explicit removal fields when removing an edge.
If a native capability is unavailable, record that and use a `Part of` or
`Blocked by` link in the body. Do not create another tracker.

The frontier is the map's open, unassigned children with no open blockers. List the
children with `list_issues` (`project: "P-DON-3"`, `parentId: "DON-50"`), follow every
page, then inspect native relations with `get_issue` (`includeRelations: true`).
Exclude completed/canceled/duplicate work, claimed work and tickets with open blockers;
missing relation evidence is not proof of no blockers. Read reporting questions first.
Within that priority, order candidates by creation time ascending, then identifier
as a tie-breaker; the initial migration preserves the old map's child sequence.
Claim the selected ticket before work. Load references on demand, not every body.

## Resume this effort

Open [Find the path through Goldy's remaining product decisions](https://linear.app/donaldsonblack/issue/DON-50)
and read its Notes first. Invoke `wayfinder` with that map URL, using the Linear
operations above. Resolve at most one non-research ticket per session. Grilling
requires the human; do not answer on their behalf. Resolve with a decision/evidence
comment, close the ticket, then add a short named link under Decisions so far.
Graduate newly sharp questions and native blockers as the frontier advances.

Use a separate task worktree based on updated `origin/main`. Refresh host skill
discovery after changing checkouts. Current scope, explicit permission grants,
real-source evidence gates and production safeguards remain binding.
