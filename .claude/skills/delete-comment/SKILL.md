---
name: delete-comment
description: Classify and remove code comments, preserve decisions in ADRs, and shrink the comment lint baseline. Use for comment cleanup or when delete-comment is requested by name.
---

Read [the comment policy](../../../docs/operations/comment-policy.md) for scope,
exceptions, inventory and ratchet commands. Work in an isolated task checkout.

For each comment in the requested scope, read its surrounding implementation and
callers before assigning one category. Record its original path, line, text,
category and action in the audit:

- **Tautology:** the code already communicates it; remove it.
- **Stale:** verify the claim no longer applies; remove it.
- **Excuse:** identify the implementation defect hidden by the comment. Remove
  the comment and file a concrete issue with evidence and acceptance criteria.
  Search existing issues first and link a matching issue instead of duplicating it.
  An explicit request to file issues authorizes creation; otherwise prepare the
  issue and obtain authorization before publishing.
- **Decision Record:** preserve the non-obvious reason in `docs/decisions/`, with
  source paths and the tradeoff, then remove the comment. Group related decisions;
  preserve existing rationale without inventing historical alternatives.

Keep functional directives, licensing notices, generated artifacts and applied
migrations intact. Classify explanatory text within these where possible, and
record the reason removal is deferred. Report any unreviewed comments honestly;
the ratchet permits remaining comments, not invented review evidence.

Remove complete comment syntax without changing strings, SQL placeholders,
annotations or executable statements. A Python body containing only a docstring
needs `pass` after removal. Check JSX empty expressions and token separation.
Use lexical or syntax-aware edits; regex replacement alone cannot distinguish
comments from program data. Keep inline-comment deletion separate from physical
line savings in estimates.

Prune the baseline, run comment-lint tests and the guidance checker, and run the
project checks for the languages changed. Verify the executable diff and record
removed comment-only lines, remaining comments, linked issues, ADRs and unchecked
areas. Follow repository approval rules for pushing, merging and deployment.
