# CLAUDE.md

@AGENTS.md

## Claude Code specifics

- `.claude/rules/architecture-invariants.md` loads automatically for `backend/**`.
- A PostToolUse hook formats only the edited backend Java file; full `spotlessCheck`
  remains part of completion verification.
- Repo skills in `.claude/skills/` are shared with Codex and OpenCode; keep them tool-agnostic
  (no Claude-only tool names in their instructions).
