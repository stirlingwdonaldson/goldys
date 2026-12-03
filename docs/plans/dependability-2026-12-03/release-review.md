# Candidate publication and operational review

Status: AWAITING OPERATIONAL ACCEPTANCE; source candidate locally verified, no publication or operation authorized. Base main is `40a301ba`; refresh again before publication.

## Proposed pull request

Title: Preserve source evidence, support retained recovery and enforce report corrections

Problem: partial or out-of-order source captures can publish plausible incorrect
facts; failed projection work can disappear or expose stale reads; reports cannot
be reopened as exact issued instances. The candidate binds CTB revenue/inventory
publication to retained captures, holds ambiguous membership/order and unscoped
Lightspeed product reports, retains unresolved processing failures, durably retries
projection generations and withholds dependent reads until publication completes.
Manual owner-only report issuance preserves authorized figures, qualifications and
exact Excel bytes, with reasoned linked corrections under concurrent issuance and
current access checks. Retained reports remain accessible during live-report failures.
Bounded CTB revenue and inventory preview/apply operators reconstruct retained raw
evidence, retain publication holds, record actor/audit evidence and permit safe retries.
Typed failure history preserves dataset/date classifications and raw references.

The candidate also adds bounded database/application crash tests and optional
projection-failure monitoring through the existing monitor. It does not authorize
historical repairs, activate monitoring or establish production/source acceptance.
See the [evidence index](evidence.md), [acceptance matrix](acceptance.md), and
[operational verification packet](operational-verification.md).

## Publication boundaries

Approval to push this exact branch and create a PR would publish reviewed source and
synthetic evidence only. It would not authorize merge, deployment, source requests,
protected backup retrieval, production queries, repair or monitor activation.
After an authorized push, watch and retain actual PR check results. A local test pass
is not CI evidence. Resolve main/migration collisions before any approved merge.

## Forward migrations and rollout prerequisites

V131 retains CTB revenue captures; V132 receipt projection generations; V133 immutable
report snapshots/issues and owner-only grants; V134 dated projection generations;
V135 failure-evidence lookup index; V136 inventory parent captures and page links;
V137 typed durable failure scopes and revenue recovery attempt audit.
Never modify applied migrations. Drain old writers before candidate activation;
older binaries do not participate in the new publication protocols. Verify exact
schema checksums and matching application revision in a separately authorized operation.

No destructive migration rollback is proposed. Stop affected admission and retain
pending/held evidence; prefer a reviewed forward fix. An older-binary fallback must
first demonstrate isolated compatibility and account for all writes after the checkpoint.
Never restore a whole database over legitimate later writes merely to reverse this release.

## Material operational limits

Current source populations and historical affected rows are unverified. The product
webhook remains raw-only with a durable scope failure until its real reporting period
and site are evidenced. CTB membership/order holds can stop otherwise plausible
corrections; source omission is not withdrawal authority. The legacy stock/waste
individual-page replay is withheld before scanning. These are prevention safeguards,
not completed historical cleanup or accepted source coverage.

Zero committed-data loss is locally exercised for bounded application/database crash
scenarios. Matching deployed durability settings, full-service backup restore, delivered
alerts/acknowledgement, capacity headroom and four completed weekly cycles still require
evidence. The user is primary responder; Harrison Black is backup, as recorded in
[owner decisions](dependencies.md). No operational acceptance claim follows from this PR.

## Previous local source candidate (historical)

Intermediate source candidate `f5f5a535f4466793bfecb1e347530b8f5a0bdaa8` contains five local commits: ingestion integrity, durable projections/crash checks, retained issuance, frontend workflows, and optional monitoring. Its [pre-run SHA-256 manifest](evidence/candidate-source-sha256.json) records the second full-run inputs. That run exposed shared CSRF test-state mutation and CTB safe-message reference regressions; corrections and another full run are required. The exact final source candidate will be recorded below.

[Forward migration checksums](evidence/migration-sha256.json) cover V131–V136. Deploy only the complete candidate; intermediate commits are review units, not releases. Main remained40a301ba on the pre-commit refresh, with no migration-number collisions.

Final source candidate: `e2c86a72932b0d3016ce45ca58afccf620a95730`, including the sixth local commit correcting safe-message compatibility and CSRF test isolation. [Final source manifest](evidence/final-source-sha256.json) binds the full-run input.141 affected tests pass. Complete backend verification passes2561 tests with0 failures/errors and8 gated skips, plus Spotless. Frontend946 tests/typecheck/lint/build and5 synthetic browser cases pass. The complete publication candidate is the branch tip after the final documentation/evidence commit; source bytes are pinned above. See the final response for that exact commit ID.

## Smallest next authorization

Publish the exact reviewed branch `codex/dependability-programme` to its configured origin and open one pull request into protected `main`, using the title and description above. This approval is required by the original request and AGENTS.md. It excludes merge, deployment, production inspection/repair, monitor activation, private backup access and external notifications. After approval, observe PR checks and retain their actual results before proposing another operation.

## Reopened source candidate — 4 December 2026

Current source: `c6a9efb40d21a0361be9b7d554140fb7f84c0eca`, including `7752b2fd` issuance/access correction
and `c6a9efb4` retained recovery, diagnostic scopes and scheduler isolation. The
[2483-file source manifest](evidence/backend-review-loop-final/source-sha256.json)
and [V131–V137 migration hashes](evidence/backend-review-loop-final/migration-sha256.json)
bind this candidate. Frontend952 tests/typecheck/lint/build and5 synthetic browser
cases pass; all554 frontend source hashes remain unchanged. Final complete backend verification passed2599 tests (2591 executed,8 gated
skips), zero failures/errors and Spotless in11m12s. All2483 source hashes unchanged.
Fresh independent combined source/evidence review cleared local blockers. Earlier final totals above are
historical only. Main refreshed40a301ba, no V131–V137 collision.
