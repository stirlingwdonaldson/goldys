# CLAUDE.md

@AGENTS.md

## Claude Code specifics

- `.claude/rules/architecture-invariants.md` loads automatically for `backend/**`.
- The `.claude/settings.json` PostToolUse hook formats only the edited backend Java
  file through `ops/agents/format_java.py`; failures remain visible. Full
  `spotlessCheck` remains part of completion verification.
- Repo skills in `.claude/skills/` are shared with opencode; keep them tool-agnostic
  (no Claude-only tool names in their instructions).
