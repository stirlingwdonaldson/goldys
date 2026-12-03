# Comment policy and ratchet

New explanatory code comments and Python docstrings are banned. Express intent in
names and structure, record non-obvious decisions in `docs/decisions/`, and track
implementation defects in GitHub issues. Existing comments remain only through an
exact path/content baseline; removing one does not buy permission to add another.
Use the [`delete-comment` skill](../../.claude/skills/delete-comment/SKILL.md) for
subsequent cleanup.

Functional directives (including shebangs, type/lint directives and SQL substitution
markers), legal notices, generated artifacts and applied Flyway migrations are
preserved. Existing instances remain in the baseline; adding a necessary new
functional directive requires an explicit reviewed policy/baseline exception.
Never change applied migrations merely to satisfy this policy.

Run from the repository root:

```sh
python3 -m pip install -r ops/agents/requirements.txt
python3 ops/agents/comments.py
python3 ops/agents/comments.py --inventory > /tmp/comment-inventory.json
python3 ops/agents/comments.py --prune
python3 -m unittest discover -s ops/agents -p 'test_*.py' -v
```

`--prune` removes obsolete entries only. It cannot grandfather new comments.
CI checks exact path, text hash and occurrence count, rejects obsolete baseline
entries, and compares the baseline against the PR base (or previous pushed commit)
to reject increases. The initial introduction bootstraps the baseline when the base
commit has none. Line movements are allowed; moving a comment between files is not.
Do not regenerate the baseline to make lint pass.

The scanner uses pinned Pygments lexers for Java, Groovy/Gradle, JavaScript,
TypeScript/TSX, Python, PostgreSQL, shell, YAML, CSS, HTML/XML/SVG, properties,
TOML, INI/systemd, nginx configuration, Dockerfiles and batch files. Python AST identifies actual
docstrings, excluding assigned multiline data strings. Markdown prose and code
examples, JSON data, lockfiles, binaries and third-party licence text are outside
this code-comment rule. Inventory output lists every unscanned path so additions
to the language coverage can be reviewed. Only Git-tracked and non-ignored untracked
files are scanned; dependency trees and ignored local artifacts are excluded.

Lexers are not full parsers; embedded languages and unusual syntax can be classified
imperfectly. Scanner tests cover strings, regex literals, template interpolation,
JSX, Java text blocks, SQL dollar strings and YAML quoting. Inspect inventory before
editing and verify executable semantics after removal. The lint never edits code.
Python docstring removal changes introspection metadata; preserve runtime-required
docstrings as functional exceptions.

Report comment-bearing lines separately from removable physical lines. Deleting
an inline comment usually saves no physical line; relocated ADR/audit text also
means source-line savings are not the repository's net line reduction.
