# A — Minimal operator software publication decision

Status: local candidate for publication review; no publication or execution authorized.
Base: current `origin/main` at `d73e5cdf` (PR293). Workspace:
`/tmp/goldys-minimal-release`, branch `codex/lightspeed-minimal-release`.
The integrated `a9ec4e63` candidate and every previous checkout remain unchanged.

## Exact dependency boundary

The executable change is only `ops/recovery/lightspeed-history-20261126/browser-recovery.js`.
Its Bun behavioral tests are adjacent in `browser-recovery.test.js`. The two delivery/runbook
files are that directory's `README.md` and `docs/operations/lightspeed-history-recovery.md`.
Supporting decision/control/review artifacts are confined to this plan directory.
The script and tests retain the reviewed integrated candidate bytes. The runbook links are
adapted to documents actually present on this minimal branch; programme/Tanda docs are not
transplanted. Server/controller, v2 policy, manifest, receipts and receipt-discovery procedure
already exist on current main. No backend, frontend bundle, configuration, schema or dependency
change is needed. No V128, Tanda publisher, labour fix or unrelated repair implementation is included.

The prior release assessment's broad “independently releasable labour fix” statement needs
qualification. Main's `CanonicalLabourQuery.currentLabourForDates` loads/filter all current
facts without a 50,000-row exception. Commit `e998ff2e` introduced a limited query while its
caller still supplied all lifetime dates; `a88a1f46` corrected that held-candidate regression.
Main has a pre-existing unbounded-history resource concern, but this review establishes no
50,000-row startup failure there. Transplanting the fix would introduce new query/index/test
dependencies unnecessarily. It stays on the integrated/held Tanda lineage.
See the independent [boundary review](boundary-review.md).

## Actual delivery and invocation

This is a **standalone browser-console operator asset**, not a Next.js page or deployed bundle.
Frontend Docker builds use the frontend directory and ship Next standalone/static/public
outputs. Backend packaging builds backend source. Neither packages the repository's `ops`
script. Publishing a Git change alone does not replace code in an already-open browser;
there is no server asset URL or automatic updater for this file.

Future publication procedure, requiring separate authorization:

1. Review/approve this exact Git diff, publish through the protected-main PR process, and pin
   the resulting immutable commit. Record the SHA-256 of the operator file and its reviewed
   manifest/policy. Do not substitute the whole integrated branch or rebuild/deploy the app
   merely to distribute this file.
2. Distribute the exact reviewed local file to the authorized operator through the approved
   artifact/repository channel; verify bytes against the recorded hash. Keep the adjacent
   instructions and evidence-preservation procedure with it. Avoid fetching/evaluating a
   mutable remote script from an authenticated browser.
3. Only after separate recovery approval, open one authenticated owner tab on
   `https://platform.swd.sh`, copy the complete reviewed local file into DevTools Console
   or a local DevTools Sources snippet, and evaluate it. Loading defines the frozen
   `goldysHistoryRecovery` API and makes no requests. Do not defeat browser paste warnings
   using instructions from an untrusted source. No loading occurred during this preparation.
4. The separately approved recovery operation invokes exactly
   `await goldysHistoryRecovery.run('MISSING')`. It selects all thirteen originals and hashes
   them, performs preflights and then can apply changes. **This is not a preview-only command.**
   Do not invoke it merely to test distribution or collect approval previews. No correction
   invocation is included in packet B.

## Software checks, rollout checks and rollback

The exact script/test pair passes 45 Bun mocked tests (204 expectations). The VM harness
asserts no fetch/selection on loading, immutable single mode, preflight/contract checks,
partial-progress receipts, unknown-outcome reload holds, reconciliation acknowledgements,
request/storage limits and useful failure stops. It does not certify real browser storage,
file chooser, clipboard, downloads, session/CSRF or deployed request limits.

Use code/hash inspection and the mocked load-only checks for distribution verification.
Before an eventual recovery, separately authorize server/version/resource and authenticated
read-only preview checks described in packet B. Existing health/API operation is unchanged;
no app restart, Flyway operation, server rollback or production SQL is part of publishing
this asset. Main's v2 API remains the required contract.

Rollback means stop distributing/using this operator and withdraw the artifact reference.
If a run was started under future authorization, stop new requests, retain local-storage and
original/annotated downloaded journals, establish server completion and reconcile all receipts.
Do not reload the older auto-running/dual-mode tool as a retry mechanism. Closing the browser
or a timeout does not roll back server commits; compensation is a distinct approved data
operation. No database rollback is associated with this software-only release.

The operator SHA-256 is `0fced3957da0990f92e3579a89ccdefdf99e6ff14559805fa7bc2a852f216d92`;
its test SHA-256 is `b6467aa7d31199e88b26f2bd1ec2bb2cd5a6590aa7a5fa6fe155148b60da8e68`.
Both match the reviewed integrated candidate byte-for-byte. The scoped Ripwire quality delta
reports zero gating findings (two test-callback dead-code classifications are non-gating;
callbacks are exercised by the passing mocked suite). No thresholds/suppressions changed.
The [independent final review](final-review.md) approves this exact bounded candidate with
no outstanding required finding. The only requested correction clarified that successful
incomplete chunks may continue while failed partial/unknown outcomes stop. Final commit IDs
are recorded in the completion report. Heavy backend and frontend suites are unnecessary for this exact diff:
no backend/Next application code changes. Tanda acceptance runs separately on its held branch.

## Decision

Approve this bounded operator software for publication review once its independent exact-diff
review and local checks pass. This approves neither distributing/executing it in a live owner
session nor any recovery. Packet [B](recovery-proposal.md) remains a proposal with unfilled
fresh-evidence and authorization fields. No reporting completeness or payroll claim is made.
