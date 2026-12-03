# Dependability programme — 3 December 2026

Status: **AWAITING OPERATIONAL ACCEPTANCE — 4 December 2026**.
All unblocked implementation and local checks are finished. All nine operational
gates remain open; no operational acceptance is inferred from synthetic tests.

Authority: [original request](request.txt), [PRD](../../prd.md), [SRS](../../srs.md), [review contract](../../agents.md). This ledger records execution and evidence; GitHub remains the issue tracker. No issue creation or external publication is authorized.

Baseline: fetched `origin/main` is `40a301ba`, matching the reliability assessment. Isolated checkout `/tmp/goldys-dependability-2026-12-03`, branch `codex/dependability-programme`. Production checkout unchanged. Assessment source: `/tmp/goldys-reliability-2026-12-03/docs/audits/data-reliability-2026-12-03/README.md`; its historical counts are attributed evidence, not current controls.

Current source `c6a9efb40d21a0361be9b7d554140fb7f84c0eca`: backend2599 tests
(2591 executed,8 gated skips), zero failures/errors and Spotless; frontend952 tests,
typecheck/lint/build and5 synthetic browser cases. All2483 source hashes unchanged.
Earlier results remain historical. No CI, deployment or elapsed operational
acceptance is claimed. See the evidence index for exact artifacts and limits.

- [Acceptance matrix](acceptance.md)
- [Work ledger](ledger.md)
- [Evidence index](evidence.md)
- [Decisions and authorization dependencies](dependencies.md)
- [Resume handoff](resume.md)

- [Operational verification preparation](operational-verification.md)
- [Engineering boundaries](engineering-decisions.md)

- [Candidate publication review](release-review.md)
- [Later independent slice rechecks](review-projection-final-slices.md)

- [Independent final review](review-final.md)
