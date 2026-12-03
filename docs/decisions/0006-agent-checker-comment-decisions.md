# Keep agent-guidance checks offline and bounded

The guidance checker (`ops/agents/check.py`) checks local inline Markdown file
links, including balanced parentheses, while leaving remote URLs and anchors to
review. Its small parser does not implement reference-style Markdown links; adopt
a Markdown parser if maintained guidance begins using them. This is the existing
scope of the check, not a guarantee that every Markdown link is validated.
Historical requirement sources are excluded from link checking because their
original bytes are preserved and verified against hashes instead.

`ops/agents/test_checks.py` uses temporary files and a fake formatter so guidance
regressions can be tested without running Gradle or accessing production.

OpenCode configuration pins plugins because this VM also hosts production and
upgrades require review. Backend architecture invariants are loaded globally in
OpenCode because its configuration lacks Claude's path scoping. Playwright selects
bundled Chromium rather than assuming branded Chrome is installed, and allows a
cold package start sixty seconds. The Spotless IDE hook formats only the edited
Java file using the project's formatter version.

OpenCode's original permission configuration depends on last-matching-rule
precedence: specific denials protect destructive volume operations, raw Docker
filesystem deletion and real environment files even with a broad shell allowance.
These comments record configuration intent, not evidence that the host enforces
it; repository safety rules continue to bind independently.

The backend ignores `.gradle-home/` to support environments whose default Gradle
cache is not writable. Lightspeed separated-feed fixtures disable Git text
normalization to preserve original CSV bytes, including CRLF separators.
