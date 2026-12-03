# Tooling comment audit

Original locations refer to main at `1307122d`. Each explanatory comment in
`ops/agents/` was read with its implementation. `.github/workflows/ci.yml` had no
comments. Functional shebangs remain unchanged as interpreter directives.

| Original location | Category | Action |
| --- | --- | --- |
| `ops/agents/check.py:1` | Functional directive | Retain interpreter selection |
| `ops/agents/check.py:2` | Tautology | Remove module description; code performs offline checks |
| `ops/agents/check.py:19–24` | Decision Record | Move parser scope to ADR 0006 |
| `ops/agents/check.py:55` | Decision Record | Move historical-source reason to ADR 0006 |
| `ops/agents/format_java.py:1` | Functional directive | Retain interpreter selection |
| `ops/agents/format_java.py:2` | Tautology | Remove function summary |
| `ops/agents/test_checks.py:1` | Decision Record | Move test isolation rationale to ADR 0006 |

See [ADR 0006](decisions/0006-agent-checker-comment-decisions.md).

Additional configuration comments, removed after review; decisions moved to ADR 0006:

| Original location | Category | Original text |
| --- | --- | --- |
| `opencode.jsonc:2` | Tautology | // opencode V2 config. Agent guidance lives in AGENTS.md; this file only wires tools. |
| `opencode.jsonc:5` | Decision Record | // Pinned so a new upstream release never runs on this box (which also hosts |
| `opencode.jsonc:6` | Decision Record | // production) without review. Bump deliberately. |
| `opencode.jsonc:11` | Decision Record | // Always loaded alongside AGENTS.md. Claude Code scopes this file to backend/**; |
| `opencode.jsonc:12` | Decision Record | // opencode has no path scoping, so it is loaded for every session. |
| `opencode.jsonc:24` | Decision Record | // Default (no --browser) resolves to channel "chrome" (branded Google |
| `opencode.jsonc:25` | Decision Record | // Chrome at /opt/google/chrome/chrome), which is not installed here. |
| `opencode.jsonc:26` | Decision Record | // "chromium" maps to channel "chrome-for-testing" = the bundled Chromium |
| `opencode.jsonc:27` | Decision Record | // already in ~/.cache/ms-playwright/chromium-*. |
| `opencode.jsonc:33` | Decision Record | // First start may download the package; don't time out on a cold cache. |
| `opencode.jsonc:39` | Decision Record | // Format each edited Java file with the project's own Spotless config (same |
| `opencode.jsonc:40` | Decision Record | // google-java-format version CI checks). The IDE hook formats only the given file. |
| `opencode.jsonc:55` | Decision Record | // Allow every non-destructive command by default; the deny rules below are the only |
| `opencode.jsonc:56` | Decision Record | // restrictions. Last matching rule wins, and deny rules apply even in auto-approve |
| `opencode.jsonc:57` | Decision Record | // mode — so the denies below override the broad allow. |
| `opencode.jsonc:62` | Decision Record | // Destructive actions — hard deny. This VM also runs production (see AGENTS.md |
| `opencode.jsonc:63` | Decision Record | // "Safety"); these are the data-destroying commands, and no agent may run them. |
| `opencode.jsonc:71` | Decision Record | // Raw filesystem deletion of Docker data (bypasses the docker CLI). |
| `opencode.jsonc:74` | Decision Record | // Secrets: never read or edit the real env file, by any tool. |
| `backend/.gitignore:3` | Decision Record | # Alternate Gradle user home, for environments where the default ~/.gradle is # not writable (e.g. sandboxed agent sessions). See README "Verified state". |
| `backend/src/test/resources/fixtures/lightspeed/separated-feeds/.gitattributes:1` | Decision Record | # Preserve source CSV bytes, including CRLF record separators. |
