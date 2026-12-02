# Independent Lightspeed operator release review

Review target: coordinator-supplied candidate `1325202e` in `/tmp/goldys-release-readiness`, 2 December 2026. The reviewer did not implement this workflow. This is a bounded software review, separate from historical recovery acceptance and production execution authorization.

## Release recommendation

**APPROVE the operator software for release on this review's scope. No confirmed Critical or Required defects found.** The manifest operator, backend v2 contracts and current runbook agree on one explicit mode, bounded requests, committed receipts and unknown-outcome handling. This verdict is separable from the coordinator's other release checks and does not authorize push, merge, deployment or recovery.

**Production recovery remains held.** Deployed binary/configuration, authenticated browser behavior, proxy/upload/connection limits, independent controls, company/site qualification or its explicit acceptance, fresh approved baselines, backup/restore objectives and separately approved execution populations require their own evidence. Historical local recovery results are not release-test results or execution authority.

## Mode and backend compatibility check

- [Operator entry point](../../../ops/recovery/lightspeed-history-20261126/browser-recovery.js) lines 326–344 rejects absent, combined or unrecognized modes before selection or requests; carries the same immutable local mode through every preview/apply; and contains no call that transitions from `MISSING` to `CORRECTIONS`. Loading only installs the frozen API. A separate explicit invocation can select the other mode; this is intentional and documented.
- [Controller](../../../backend/src/main/java/com/goldys/platform/api/LightspeedHistoricalRepairController.java) lines 48–69 accepts exactly the multipart fields sent by the client: `file`, `mode`, and apply-only `approvedPreviewSha256`. The application service requires the existing `connectors:WRITE` permission. The cookie/header names and raw-token handling agree with `SecurityConfig` and `SpaCsrfTokenRequestHandler`; the historical-repair path is not a listed webhook exemption.
- [Server review/result](../../../backend/src/main/java/com/goldys/platform/connectors/lightspeed/LightspeedHistoryRecovery.java) lines 224–274 and 314–338 matches the client's `goldys-history-20261126-v2` policy, digests, counts, sorted identities, qualifications and result fields. In `MISSING`, retained plus pending equals all rows while financial corrections remain a retained subset. In `CORRECTIONS`, pending equals financial corrections; retained need not equal all rows when missing identities still exist. The client permits this real contract.
- Server changes are sorted using Java string order; client validates strict ascending string order. Successful requests select the first 2,000 pending identities; successful continuation therefore legitimately checks the remaining suffix. Four workers can commit batches out of order, but any failed wave returns a failure and the client stops before applying a suffix assumption to that partial failure.

## Progress, receipts and unknown-outcome check

- [Client result validation](../../../ops/recovery/lightspeed-history-20261126/browser-recovery.js) lines 108–130 checks the complete returned preview, one-mode counts, at most 2,000 committed rows, remaining work, complete/failure consistency, operation UUIDs and unique receipt UUIDs. Receipt order is unrestricted, matching the server's concurrent receipt queue. The expected receipt count is valid for committed 25-row batches plus at most one short final batch.
- [Server apply](../../../backend/src/main/java/com/goldys/platform/connectors/lightspeed/LightspeedHistoryRecovery.java) lines 100–159 joins every started batch before returning. Committed counts and receipt IDs describe those completed transactions. A batch failure or deadline stops the operator, retains evidence and requires a fresh invocation/preview. Validated partial failure has a known committed outcome, so it does not acquire the unknown-outcome reconciliation hold.
- [Dispatch/persistence](../../../ops/recovery/lightspeed-history-20261126/browser-recovery.js) lines 252–285 checkpoints `OUTCOME_UNKNOWN` before an apply request and checkpoints returned responses before validation. HTTP errors, malformed/oversize responses, lost responses and timeouts preserve that unknown intent; final-stage server failure after batch commits is consequently treated conservatively. Storage failure prevents subsequent requests. Receipt IDs remain in memory if response persistence fails; download is attempted on every exit.
- [Reload/reconciliation](../../../ops/recovery/lightspeed-history-20261126/browser-recovery.js) lines 150–195 scans retained journals, holds an unresolved same-file hash/mode even after tool reload, and requires an exact run/digest acknowledgement. The annotation preserves the original unknown state and response. It is an operator assertion, not proof or authorization. Holds are scoped to the same mode; no cross-mode browser lock is promised. One tab, preservation of storage and independent completion/receipt discovery remain explicit operational requirements.
- [Current runbook](../../operations/lightspeed-history-recovery.md) explains that a timeout is not rollback and links to the exact-digest, all-matching-operations receipt-discovery procedure. That procedure uses the actual immutable operation-plan and batch references produced by the backend. It also requires verifying server completion before retry; a fresh preview alone is explicitly insufficient.
- Stop messages identify mode/contract conflicts, stale previews, partial failure, unknown prior run/digest, missing session token, storage/response/request/time budgets and no progress. The final console message directs preservation and independent reconciliation. HTTP failures retain the response and status for investigation even though the thrown message itself is generic.

## Focused mocked suite check

Executed only:

```sh
bun test ops/recovery/lightspeed-history-20261126/browser-recovery.test.js
```

Observed: Bun **1.4.2**, **45 pass, 0 fail, 204 expectations**, one file, reported **589 ms**. Coverage includes both explicit modes, 2,000-row continuation, preflight conflicts, expiration, partial stop/resume, lost response/reload/reconciliation, timeout, HTTP conflict, storage failure, malformed responses, receipt reuse, response size and elapsed limits.

The mock uses one-byte synthetic files with stubbed hashing, a VM browser facade and a simulated server. Its default correction fixture makes retained equal all rows and its two-row failed partial fixture is not representative of a full 25-row transaction in a large file. These are test-model limits, not observed server/client incompatibilities: the actual server counts and batching were read separately. The suite does not prove real-browser file selection, cookie/session handling, download success, durable storage availability or cancellation behavior.

## Full-manifest client-budget check

To resolve the untested journal/request-size concern, ran an in-memory Bun probe reusing the existing harness, with every manifest file's full row count pending, fixed five qualification strings of 170 characters, and otherwise ordinary successful server-shaped responses. No repository test or application code was edited.

Observed: **COMPLETE**, **411,260 identities**, **450 requests**, **212 applies**, **16,458 retained receipt IDs**, **1,383,778-byte JSON journal**. This fits the 512-request and 2-MiB per-journal limits even with all identities missing. It establishes size/count feasibility for this response model; it does not measure source parsing, network/DB time, browser heap or deployed resource budgets.

## Nonprefix partial-batch check

To resolve the mock's unrealistically small failed-partial fixture, ran a second in-memory harness probe with 101 pending rows and a failed wave where only the second 25-row batch committed. Its remaining identities were consequently not a suffix of the original plan. The server-shaped response included 25 inserted rows, 76 remaining rows, one receipt and `BATCH_FAILED_OR_PRECONDITION_CHANGED`.

Observed: first run **STOPPED** on the partial failure, retained the committed receipt with request state **VALIDATED**, and issued no continuation for that failed result. A new explicit invocation previewed the nonprefix remaining identity set and completed with exactly **76 inserted rows**. This confirms the suffix progress check does not incorrectly reject or miscount resumed real batch failures. This probe still mocks transaction execution; PostgreSQL behavior was inspected in server code/tests, not rerun.

## Remaining limits and material risk

Reviewed `AGENTS.md`, `docs/agents.md`, the code-review persona, backend invariants, relevant current-state guidance, the operator source/tests/runbook, controller/application service, manifest/recovery/budget/receipt implementation and relevant integration-test assertions. The historical lineage README was used only to distinguish earlier local recovery evidence from current release/operation authority.

No backend or frontend suite, real browser, source retrieval, original export, private baseline, environment/credential file, database query, recovery execution, production operation, push, merge, deployment or external communication was performed. Coordinator-owned full-suite, documentation-link and final-matrix evidence remains separate. No recursive delegation occurred. Browser download/local-storage failures, other tabs/browsers, deleted journals, live ingestion contention and deployed request budgets remain material operational limits; the tool and runbook disclose them and stop conservatively where observable.
