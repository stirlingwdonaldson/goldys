# Repository comment audit — 3 December 2026

The audit starts from `1307122d` and covers tracked source, tests, configuration and
executable documentation. Three GPT-6.1 Sol agents reviewed backend, frontend and
services/operations; the coordinating agent covered tooling and documentation code.
A fresh GPT-6.1 Sol reviewer checked the lint, skill and representative changes.

Detailed inventories retain original locations and classifications:

- [Backend](comment-audit-backend.md), with [ADR 0003](decisions/0003-backend-comment-decisions.md).
- [Frontend](comment-audit-frontend.md), with [ADR 0004](decisions/0004-frontend-comment-decisions.md).
- [Services and operations](comment-audit-services.md), with [ADR 0005](decisions/0005-service-comment-decisions.md).
- [Tooling](comment-audit-tooling.md), with [ADR 0006](decisions/0006-agent-checker-comment-decisions.md).
- [Executable documentation](comment-audit-documentation.md), with [ADR 0007](decisions/0007-audit-and-mockup-comment-decisions.md).

The audit units differ: some inventories group adjacent comments, while the lint
uses lexer tokens. Do not sum these as if they were equivalent comment counts.
Original comment text in the audit is historical evidence, not active instructions
or a claim that every old statement remains true. ADRs retain existing reasons;
they do not supersede product scope or current architecture authority.

Required interpreter/compiler/linter directives, attribution, optional environment
assignment examples, generated Gradle wrappers, applied Flyway migrations and
hash-reviewed historical evidence remain intact. Migration changes would invalidate
checksums. Generated wrapper comments are upstream-owned, including licences and
portability explanations; no local wrapper rewrite is attempted. Retained comments
are fingerprinted in the [baseline](../ops/agents/comment-baseline.json), governed
by the [policy](operations/comment-policy.md). The lint rejects new/changed comments,
requires obsolete entries to be pruned, and rejects baseline growth against the base
commit. Markdown prose/examples, data and binaries are outside the comment rule.

## Line estimate

The original lexical inventory contains approximately **11,307 comment-bearing
lines**, of which **10,825 are removable physical lines** if every detected comment
were deleted. This includes required/generated/immutable exceptions, so it is an
upper estimate rather than the safe deletion target. Inline comment removal can
save characters without removing a physical line. The scanner includes Python
module/class/function docstrings and excludes strings used as program data.

ADRs and the per-comment audit add documentation, so source-line savings do not
mean the repository has fewer total lines. The audit deliberately retains exact
historical evidence of what was removed.

The current baseline retains **344 lexer comment tokens spanning 801 lines**.
The difference is approximately **10,253 comment-only lines removed** from source;
whitespace and formatting can make the Git line delta differ.

## Verification

Executable-token equivalence checks cover edited Java and service scripts;
frontend TypeScript transpilation is compared with comments removed. Python AST
comparison excludes documentation metadata and accounts for `pass` in formerly
docstring-only Protocol methods. Equivalence is not a substitute for full runtime verification.

The fresh reviewer identified nginx lexer selection and shell comments without a
trailing newline as lint gaps. Both were fixed and added to the regression tests.
The skill exercise correctly preserved functional shebangs and migrations, replaced
a docstring-only method body with `pass`, and respected issue-publication authority.
No production stack, production database or live source integration was operated.

## Filed implementation issues

- [Remove the Sandcastle legacy approval flag adapter after upstream upgrade](https://github.com/stirlingwdonaldson/goldys/issues/297)
- [Verify the development Compose database startup and migrations](https://github.com/stirlingwdonaldson/goldys/issues/298)
- [Verify approximate 2027 university calendar fixtures](https://github.com/stirlingwdonaldson/goldys/issues/299)
- [Qualify forecasting backtests without historical booking or weather snapshots](https://github.com/stirlingwdonaldson/goldys/issues/300)
- [Restore Chromium process sandboxing in the OpenTable sidecar](https://github.com/stirlingwdonaldson/goldys/issues/301)
- [Use native team identity for labour reporting keys](https://github.com/stirlingwdonaldson/goldys/issues/302)
- [Retain CTB report membership before multi-page recovery](https://github.com/stirlingwdonaldson/goldys/issues/303)
- [Replace English completion recovery heuristic with structured assistant state](https://github.com/stirlingwdonaldson/goldys/issues/304)
- [Claim forecast execution in the database before adding replicas](https://github.com/stirlingwdonaldson/goldys/issues/305)
- [Expose bounded WET evidence truncation and a continuation path](https://github.com/stirlingwdonaldson/goldys/issues/306)
- [Populate metric provenance from actual resolved timestamps](https://github.com/stirlingwdonaldson/goldys/issues/307)
- [Prevent connector failures from retaining credential-bearing exception text](https://github.com/stirlingwdonaldson/goldys/issues/308)
- [Replace Lightspeed product-day UTC-arrival guess with observed report scope](https://github.com/stirlingwdonaldson/goldys/issues/309)
- [Bound CSV upload memory before accepting multi-gigabyte multipart input](https://github.com/stirlingwdonaldson/goldys/issues/310)
- [Page all reconciliation decisions in the My work queue](https://github.com/stirlingwdonaldson/goldys/issues/311)

## Observed local checks

- Comment lint: 344 exact grandfathered occurrences; 13 scanner/guidance tests passed.
  Guidance links, 19 skill entries, requirement hashes and dispositions passed;
  the skill's frontmatter validator passed.
- Java: all 1,082 edited Java files initially matched executable token streams;
  Spotless applied and `spotlessCheck` passed, and main/test compilation passed.
  The full `./gradlew spotlessApply test spotlessCheck` run failed during tests with
  `java.io.IOException: Disk quota exceeded`; no full backend pass is claimed.
- Frontend: typecheck and lint passed. After all removals, 299 changed JS/TS files
  preserved transpiled runtime output except the intentional ESLint configuration
  enabling existing empty catch blocks. CSS declarations and Docker instructions
  were unchanged. The focused weekly Excel suite passed 15 tests. Full Vitest runs
  had missing ephemeral temporary-directory startup failures; a stable `/tmp`
  focused rerun passed, but a full pass was not obtained. Next.js compiled
  successfully, then failed with a cache-write quota error and build-worker exit 1.
- Services/operations: 70 standard-library Python tests, 45 browser-recovery tests,
  20 forecast/model tests and 3 classification predictor tests passed. Python AST,
  script token and shell syntax checks passed. Forecast API TestClient stalled in
  AnyIO even with a stable temp directory; full API suites remain unverified.
- Agent worker: 3 budget tests passed; the full suite/typecheck/build could not be
  completed because dependencies were unavailable and installation hit disk quota.
- No browser end-to-end, live integration, production operation, host skill
  registration, remote CI or deployment verification was performed.

The tracked source diff removes approximately **9,600 net physical lines** after
formatting. New lint/tests and documentation are separate additions. Both the
original approximately 10,800-line potential and the actual source reduction are
estimates based on the defined lexical scope, not reductions in executable logic.
