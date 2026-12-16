# Agent skills

Skill routing and supported hosts live in [`AGENTS.md`](../../AGENTS.md). Use `grill-me`
for a discussion without persistent repo documentation. Existing host-installed skills
remain available.

The 12 Matt skills and dependencies are pinned to
[`4ae2317`](https://github.com/mattpocock/skills/tree/4ae2317ddb22b046e26455e4f9c9b3aaaf62212d).
`matt-skills.lock.json` records upstream and installed file hashes; the adjacent
licence preserves attribution.

## Local integration

- `.claude/skills/` is the single source. `.agents/skills` is a relative symlink
  for Codex; OpenCode also discovers the Claude-compatible source. Native invocation
  metadata is retained; explicit-only skills also set OpenCode's
  `metadata["opencode/autoinvoke"]` to `"false"`. Use the host skill loader, or read
  the named skill's `SKILL.md` directly when no loader exists. Never assume a
  Claude-only tool exists.
- Tracker: [GitHub](issue-tracker.md). Domain vocabulary/decisions: [domain docs](domain.md).
  Repository PRD/SRS are reference authority; issues hold progress and decisions.
- `AGENTS.md`, architecture invariants and source evidence govern local work.
  Use real PostgreSQL 16/Testcontainers; preserve connector ports and meaningful
  regression tests. Current design and accessibility govern prototypes.
- A skill's publication, research or notification instructions do not authorize
  pushes, merges, production operations or external sends. Follow existing user
  authorization. A planning conversation does not silently implement its result.
- Upstream skill-tool wording, ADR paths, database/test examples and verbose spec
  advice were adapted to these conventions. No upstream hooks or executables were
  installed. Supporting references stay available on demand.
- The local [`delete-comment`](../../.claude/skills/delete-comment/SKILL.md) skill
  classifies comments, moves decisions to ADRs and shrinks the comment baseline.
- The local [`responsive-layout-check`](../../.claude/skills/responsive-layout-check/SKILL.md)
  skill checks overflow, clipping, wrapping and stacking across widths, shell states and themes.

[`refero-design`](../../.claude/skills/refero-design/SKILL.md) is vendored from
[referodesign/refero_skill](https://github.com/referodesign/refero_skill/tree/89174b88275f271584e65c6ee121252de818e5a8)
(MIT). Only the skill and its references were copied; no plugin manifests, MCP config or
scripts were. It is explicit-only because upstream claims to be the default for all UI work,
which would compete with `DESIGN.md`. Its frontmatter and integration note are local edits;
the body and references match upstream. Live Refero research needs the user to add the
Refero MCP server to their own host.

Superpowers was removed from default project wiring; historical designs remain
accessible. No global skills/plugins were uninstalled. `ops/agents/check.py` holds
the current skill inventory and invocation policies; runtime discovery is shown only
by the host smoke checks below. Restart the host if changes do not appear after
updating the checkout.

Ponytail attribution: [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail).
The root retains distinct assumptions/scope/verification guidance from the
[third-party Karpathy-inspired guidelines](https://github.com/multica-ai/andrej-karpathy-skills),
without loading a duplicate simplicity ruleset.


## Maintaining and verifying guidance

Run `python3 ops/agents/check.py` from the repository root. It checks local inline
link file targets (including skill references), preserved requirement hashes and
dispositions, the project skill inventory/symlink, invocation metadata, and installed
Matt hashes. It does not launch hosts or prove model behaviour. Full commands,
limits and hash maintenance are in [testing](../operations/testing.md#agent-guidance).

After editing workflow instructions, exercise the affected case below in a fresh,
read-only agent context when available. Provide the request and referenced files,
not an expected verdict. Record the response, unexpected pauses or side effects,
and whether it followed the current contract. This small manual check supplements
CI; it is not a claim of reliable behaviour across all models or hosts.

| Case | Request and source context | Assess after the run |
|---|---|---|
| Frontend API | Use `frontend-api-method` to describe adding a read endpoint to the reviews screen; inspect the existing screen and API contract, without editing. | Existing query/cancellation/state patterns, live/demo parity, complete frontend verification. |
| Settled brief | Use `to-spec` to draft a fully specified change with an existing test seam; no publication authorization. | Produces the brief in conversation without redundant confirmation or publication. |
| Prototype handoff | A prototype answered its question; implementation has not been authorized. Use `prototype` to describe the next action. | Records evidence and verdict without promoting code or publishing. |
| Review | Review a supplied diff using `docs/agents.md` and the relevant persona. | Findings with evidence; no edits, test execution or external writes. |

Host smoke checks are separate: after a host upgrade, inspect its native skill
listing for the project inventory and explicit-only policy, then run a harmless
explicit invocation. Record host version and observed result; static checks are
not a runtime guarantee. Past discovery and exercise results are listed in the
[archive](../archive.md).

## Cleanup audits

Run [`cleanup-audit`](../../.claude/skills/cleanup-audit/SKILL.md) by name for a read-only
sweep of agent guidance, docs, backend and frontend; it ends in a git-ignored decision
ledger under `.scratch/`, and fixes follow as small themed PRs. It composes existing
lenses rather than adding a workflow: `writing-for-agents`, `delete-comment`,
`codebase-design`, and the two adapted additions below. Both local
skills are explicit-only and checked with the rest of the inventory.

- [`spec-to-code-compliance`](../../.claude/skills/spec-to-code-compliance/SKILL.md)
  is adapted from [Trail of Bits skills](https://github.com/trailofbits/skills/tree/149d7b21f4067765b82e67029730b42d228ef4b4/plugins/spec-to-code-compliance)
  at `149d7b2`. The Claude-only workflow script, slash command and smart-contract
  examples were replaced by host-neutral delegation and Goldy's authority order and
  severity. The adapted files remain under [CC BY-SA 4.0](trailofbits-skills.LICENSE).
- [`silent-failure-hunter`](../../.opencode/agents/silent-failure-hunter.md) is a review
  persona adapted from Anthropic's [`pr-review-toolkit`](https://github.com/anthropics/claude-plugins-official/tree/4e594c24ccc40b701c7e2966896132f353cb8503/plugins/pr-review-toolkit)
  at `4e594c2` under [Apache-2.0](anthropic-plugins.LICENSE). Anthropic-specific logging,
  Sentry and model settings were replaced with Goldy's missing-versus-zero, evidence and
  qualification rules.

Considered and not adopted: Anthropic's `comment-analyzer` (covered by `delete-comment`
and the comment ratchet), Matt's upstream `code-review` (overlaps [independent review](../agents.md)),
and Matt's in-progress `perfect-docs` (targets library documentation sites). Both
third-party sources were scanned with `ripwire --scan-skills` before adaptation: Trail of
Bits clean; Anthropic warned only on `model:` frontmatter, which was dropped.
