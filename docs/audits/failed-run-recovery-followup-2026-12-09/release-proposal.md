# Proposed PR and release gates

Proposed PR: **Add bounded failed-run discovery, retained-payload rehearsal and recovery evidence**.
Base: protected main. Branch: `codex/failed-run-recovery`.

The application change adds paginated failed/partial-run and exact recovery-candidate
discovery, including zero-payload runs. It preserves historical outcomes and all
source-specific holds. The opt-in PostgreSQL 16 rehearsal processes nine retained
payloads twice and verifies financial totals and complete business-row stability.
This follow-up adds exact stocktake/LS comparisons, source requests and a proposed
records-needing-review UI area; it does not implement that UI or repair held data.

Prior local code commits: `d1cc3789`, `92a005cc`. The evidence follow-up is a separate
local commit. Prior recorded backend validation: 2,731 passed/nine skipped, Spotless
passed, nine-payload rehearsal separately passed. Current follow-up changes are audit
scripts/docs only; see review and local check results in this folder. No published CI
or deployed verification is claimed.

1. Request explicit approval to push this exact reviewed local branch/head and open
   the proposed PR. Do not force-push. Observe required PR checks and attach the PR.
2. After observed CI/review, request merge approval for the exact PR/head; merge via
   GitHub, never locally. Recheck if the head changes.
3. Prepare an exact merged-SHA deployment packet before requesting deployment approval:
   current migration checksums, immutable image/JAR/build identity, release directory,
   backup/restore safeguards, bounded backend operation commands, schedule handling,
   and startup/projection controls. Follow the existing isolated-release runbook.
   No deployment approval is requested now: there is no merged release or exact
   executable packet. Do not treat stored runtime metadata as binary attestation.
4. After separately authorized deployment verify actual artifact provenance, discovery
   behavior/permissions, no new unexpected failures, and unchanged protected business
   controls. No source refresh or recovery apply is implicit in deployment.
5. Recovery remains separately gated by source evidence, exact preview/manifest,
   recovery-write regression, before/after controls and explicit operation approval.
   None is eligible now. Do not replay C1 already-present data or retry permanent
   invoice/stocktake/Lightspeed holds unchanged. Incident resolution is separate.

No production Compose command, direct SQL mutation, source pull, PR publication,
merge or deployment was performed in this continuation.
