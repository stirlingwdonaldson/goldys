# Independent review

Codex is the primary host. Claude Code and OpenCode use the same review contract.
For a requested review, or a substantial or sensitive change (permissions, money,
raw evidence, migrations or agent authorization), use a fresh-context reviewer when
available. Routine small fixes use focused checks without mandatory fan-out.

## Host routing

In Codex, use the host’s subagent tool and pass the reviewer the target worktree,
base/diff or exact files, task acceptance criteria, and the applicable persona file
below. Ask for findings independently; omit the implementer’s expected verdict.
Claude Code can read the same persona files with its native delegation tool.
OpenCode registers them as subagents and exposes the commands below. If delegation
is unavailable, perform the same review in-session and disclose that it was not independent.

| Persona | Reference | Purpose |
|---|---|---|
| `code-reviewer` | [Code review](../.opencode/agents/code-reviewer.md) | Correctness, readability, architecture, security and performance |
| `security-auditor` | [Security review](../.opencode/agents/security-auditor.md) | Exploitable risks on the changed trust boundary |
| `test-engineer` | [Test review](../.opencode/agents/test-engineer.md) | Coverage gaps and proposed regression cases |
| `silent-failure-hunter` | [Failure review](../.opencode/agents/silent-failure-hunter.md) | Swallowed errors, false success, missing shown as zero, invisible fallbacks |

Start with the code reviewer. Add security or test specialists in parallel when
the change warrants those perspectives, or when explicitly requested. Add the failure
reviewer when a change touches error handling, fallbacks, ingestion outcomes or
reporting qualification. Keep the configured model unless the user requests an override.

## Review contract

- Read the affected code and relevant project instructions. Backend reviews load
  the architecture invariants and relevant current-state section; UI reviews load
  the applicable design guidance. Report invariant violations with their impact.
- Reviewers inspect and report; they do not edit, publish, operate production or
  delegate further. Test execution belongs to the implementing session unless
  explicitly included in the review assignment with a safe environment.
- Return actionable findings with severity, file/line, failure scenario and evidence.
  Distinguish confirmed defects from hypotheses. If no findings, say so and name
  unchecked areas. A review verdict does not authorize push, merge or deployment.
- The implementing session addresses findings within existing task authorization
  and reruns affected checks. Writing tests is implementation, not a reviewer action.

## OpenCode commands

`/review [target]` selects code review; `/test [target]` selects test strategy/coverage
review; `/ship [target]` explicitly requests all three perspectives and a combined
readiness report. Without a target, inspect uncommitted changes. Shipping remains
subject to the root Git and production safeguards.
