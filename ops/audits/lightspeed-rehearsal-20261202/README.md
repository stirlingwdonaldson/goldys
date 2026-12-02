# Lightspeed bounded offline rehearsal — 2 December 2026

This prepares W1 of the [incomplete-data programme](../../../docs/plans/incomplete-data-2026-12-02/README.md#w1--p0-recover-reviewed-lightspeed-merchandise-history). It does not authorize production repair, source retrieval or deployment.

## Fresh retained-byte and baseline evidence

[Baseline summary](baseline-summary.json) records all thirteen original file hashes, byte lengths, row/quantity/gross/tax controls and a fresh read-only production snapshot at **13:15 Melbourne**. Python's CSV parser independently checked 411,260 distinct source identities and per-file controls against the committed [reviewed manifest](../../../backend/src/main/resources/lightspeed-history-20261126.json).

The snapshot contains **41,743 current rows and 19 earlier versions**, leaving **369,517 missing identities**. No current target-date identity lies outside the manifest and no manifest identity conflicts on date/site. All fourteen financial differences match the exact reviewed version/raw/value preconditions, and ten source-name differences are retained. All eight distinct referenced raw payloads have valid byte hashes and lengths. Payment and headline controls are captured separately; their figures are never added to merchandise sales.

The audited helper forced default and transaction read-only, repeatable read, 30-second statement timeout, 1-second lock timeout and 15-second idle timeout. Original rows, SQL containing source IDs and diagnostics stay private in `/tmp/goldys-lightspeed-private-20261202c`, mode 0700. The summary contains aggregates/hashes only. Baseline SHA-256 is `9a7c81efd5a815d18b33a8853f38057e444603010e949544dfedf20ee60fc8be`; all-history fixture SHA-256 is `34c6c89dafebe5703fa1f843330c0b85380be97da5d6a1ae9b54d2ee7b641eca`.

A [second read-only snapshot](recheck-summary.json) at **13:24 Melbourne** found identical current/history hashes, all original-file hashes, payment/headline controls and correction preconditions. It checks raw references for current and historical versions, records production Flyway version 126/checksum, and binds the capture script hash.

## Repeatable capture and isolated rehearsal

`capture.py` uses only the existing [audit.read](../historical-coverage/audit.py) helper against the explicitly selected `goldys-prod-postgres-1` container. It accepts only a new output directory immediately beneath `/tmp`, uses restrictive permissions, checks original hashes/controls and rejects duplicate source IDs, unexpected current identities, date/site conflicts or invalid raw references. It captures manifest identities even when their stored date is outside the approved dates. SQL goes through a private file and stdin, never a huge process argument. Raw integrity work deduplicates raw IDs before hashing their bytes.

```sh
python3 ops/audits/lightspeed-rehearsal-20261202/capture.py \
  --output /tmp/goldys-lightspeed-private-NEW
python3 -m unittest discover -s ops/audits/lightspeed-rehearsal-20261202 -p 'test_*.py'
cd backend
env -i PATH="$PATH" GOLDYS_HISTORY_FULL_REHEARSAL=true \
  GOLDYS_HISTORY_BASELINE=/tmp/goldys-lightspeed-private-NEW/baseline.ndjson \
  ./gradlew test --tests '*LightspeedHistoryFullRehearsalIntegrationTest.fullReviewedManifestThroughAuthenticatedOperation'
```

The opt-in test uses a PostgreSQL 16 Testcontainer and mocked HTTP authentication/CSRF. It explicitly disables CTB scheduling, Tanda startup/scheduled sync, SFTP, all known opt-in import/replay runners, and mocks unrelated projection/classification startup runners. The process receives an empty application environment. There is no live application server or source fetch. The shared PostgreSQL test configuration supplies the disposable database connection.

The baseline and complete historical fixture are checked against their captured hashes, and the committed manifest hash is checked before use. Missing/correction expectations come from fresh previews and identity sets; historical insert counts are not the acceptance oracle. Unapproved version/value differences still fail closed. The test checks bounded progress, retained current facts after missing-only insertion, unchanged older histories, preservation of all nonfinancial correction fields, exact source identities/date/quantity/gross/tax, original-byte provenance, empty retries, annual totals, daily projection parity and historical product quantities.

Historical raw payloads are not copied into the disposable fixture. The test temporarily drops its local canonical→raw FK and restores it `NOT VALID`; every newly inserted recovery row must have real locally persisted bytes. This fixture procedure is forbidden in production.

## Approval and rollback boundary

Production remains held pending independent company/site association or explicit acceptance of the documented site-96181 qualification; deployed operation/version and request/time limits; approved backup/restore checkpoint; fresh per-file/per-mode previews; and explicit approval naming these thirteen hashes, date scope, missing-only phase and separately reviewed financial corrections. The current operation commits at most 2,000 changes/request in 25-row batches; partial progress requires fresh previews before retry.

The earlier rehearsal below predates the receipt-enabled compensation implementation. The current local procedure and its separate verification boundary are described below; none of these endpoints authorize production application.

Rollback first stops further approved application and reconciles committed IDs to the baseline. Uncommitted batches roll back normally. Committed repairs require reviewed compensating bitemporal successors, retaining raw bytes and prior versions, followed by affected projection reconciliation. An older binary alone does not undo data changes; whole-database restoration must not overwrite unrelated concurrent work.

Date-only source observations remain sale-closed dates; no historical timestamps or 02:00 boundary are invented. Product numbers remain blank; source names are not cross-source dish identities. Ten observed name differences remain retained. Sauce modifiers are not meals. Source-empty 28 January and 25 December remain unobserved. Independent monthly controls and lifetime source completeness are still absent.

## Verification

Five offline capture-safeguard tests pass, including fractional financial corrections and stale-version rejection. Focused recovery integration/parser tests pass. The earlier full rehearsal is recorded below; receipt-enabled verification and the final backend suite are separate coordinator-owned checks. No production writes, source fetches, credentials/environment-file reads, production Compose actions, push, merge or deployment occurred.

### Earlier full private-data result — before atomic batch receipts

[Aggregate rehearsal result](rehearsal-summary.json): **passed**, 921.904 test seconds; Gradle wall time **15m 33s**. The actual Java parser/manifest accepted **411,260 / 411,260 unique retained source observations (100%)**, with zero held/rejected observations in this reviewed population. This is a retained-byte hit rate, not a vendor completeness claim.

| Control | Observed |
| --- | ---: |
| Missing identities inserted | 369,517 |
| Reviewed financial successors | 14 |
| Current identities | 411,260 |
| Total versions, including retained history | 411,293 |
| Earlier pre-existing versions retained unchanged | 19 |
| Original current rows preserved in missing-only phase | 41,743 |
| Retained source-name differences | 10 |
| Financial/date mismatches | 0 |
| Metadata/history mismatches | 0 |
| New/corrected current facts with original-byte provenance | 369,531 |
| Daily projection mismatches | 0 |
| Facts/versions added by empty retries | 0 |
| Bounded apply requests | 205 (192 missing; 13 correction) |
| Explicit empty retry calls | 26 |
| Total apply calls | 231 |

All 26 file/mode combinations completed. 2025 quantity is 454,317; gross $6,440,790.38; tax $583,412.68. Historical merchandise checks retain the separately named products and `No Parma Sauce` modifier. The local full-test XML is retained privately at `/tmp/goldys-lightspeed-private-20261202c/full-rehearsal-report.xml`.

Focused normal recovery tests: three executed, zero failures/errors/skips. Parser tests: nineteen discovered, eighteen executed successfully, one pre-existing environment-gated `measuresRetainedReportCoverage` test skipped. The full opt-in rehearsal has no skipped tests and validates the actual thirteen retained originals. Five offline capture-safeguard tests pass. The coordinator owns the final combined focused/full backend checks after other programme changes are ready; those results are separate from this observed rehearsal.

The count limits do **not** bound total runtime, lock waits or memory. Production approval must name finite HTTP/proxy request, database statement/lock and overall resource/elapsed-time stop limits, and verify partial-progress behavior under those limits. That earlier manifest operation had no explicit write-transaction timeout. The local implementation now sets the transaction/SQL limits below; deployed connection/upload/proxy behavior remains unverified. The 15-minute local result is not a production estimate or evidence that live proxy/concurrency limits are safe. Production execution remains held until these operational limits and backup/recovery conditions are reviewed.

## Receipt-enabled local operation and compensation

This implementation is local readiness work. The earlier 15m33s result proves the pre-receipt path only. Representative receipt/timeout/compensation verification passed: ten PostgreSQL recovery integration tests, one monotonic-budget test and 48 architecture tests, with zero failures/errors/skips (coordinator run, 43 seconds). These cover actual after-commit projection delivery, historical as-of membership, full-field financial restoration, metadata-only successors reusing raw IDs, strict evidence binding, atomic receipt/run/canonical rollback, source lock timeout and deadline/resume. The new thirteen-file receipt-enabled rehearsal passed as recorded below; the final backend suite remains a separate coordinator-owned check. Company/site qualification, production deployment, backup/restore, exact approved execution scope and restore objectives remain holds.

Forward manifest previews now identify `goldys-history-20261126-v2`. Each committed canonical batch atomically retains a `lightspeed-history-recovery-batch` raw receipt and its ingestion run. The receipt binds its versioned schema, exact original plan ID/hash, CSV ID/hash, preview digest, mode, original baseline digest and at most 25 before/produced snapshots. Snapshots are read back at persisted database precision before their receipt is frozen. The original CSV/plan persistence behavior is unchanged. Returned `batchReceiptRawIds` identify only committed batches. Raw evidence, failed/partial request evidence and old versions remain immutable.

Compensation accepts a **batch receipt UUID**, never caller-supplied financial values or a CSV raw ID alone:

- `POST /api/connectors/lightspeed/historical-repair/compensation-preview`, form parameter `batchReceiptRawId`.
- `POST /api/connectors/lightspeed/historical-repair/compensation-apply`, form parameters `batchReceiptRawId` and fresh `approvedPreviewSha256`.

Both use the existing owner-authorized `connectors:WRITE` path and session/CSRF safeguards. Preview is read-only. The binary validates exact source/fetcher/content type/size, authoritative byte hashes, strict versioned schemas and the complete operation→CSV→batch binding. Legacy operations without committed batch receipts are **held**, even when a current row references their CSV. No row is judged eligible merely because its raw ID matches.

Each compensation request covers one entire original committed batch (at most 25 facts). Under the existing table-then-source lock order, it checks exact current versions, all fact/metadata fields, original history and a fresh preview digest. Any changed row holds the whole batch; compensation does not overwrite later legitimate financial or metadata corrections, including successors reusing the original CSV raw ID.

For `MISSING`, compensation closes only the exact produced version's system-time interval. It leaves valid time, every fact field, original bytes and all history intact. No current fact remains for that observation, and no zero/negative balancing sale is invented. This is an administrative retraction of the recovery observation, not a declaration that the vendor deleted a sale.

For `CORRECTIONS`, compensation verifies the manifest-approved pre-version and copies **all** its fields into a new successor, including adjustment, both sale-time fields and valid-time bounds. The original and reviewed correction versions remain closed history; neither is reopened. The new successor references an immutable compensation intent, which links the original batch and operation evidence. Each intent, result receipt, receipt ingestion run and canonical change share the same transaction. A failed batch leaves none of those new rows committed.

Withdrawal/reversal publishes the normal affected-date event after commit. Current resolved sale-line views reflect current membership, and the normal debounced listener recomputes affected day aggregates. Verification must check this projection convergence; an operation response alone does not certify a report.

A fresh retry succeeds with zero changes only when the committed compensation receipt, exact closed original version, current result and complete per-identity history digest all match. Intervening history makes a retry held even if current membership is absent again. Histories beyond the bounded 64 versions/identity require separate review rather than unbounded loading. There is no automatic reapply, inverse replay, raw deletion or whole-database restore.

### Finite local budgets and stop conditions

| Resource | Local default |
| --- | --- |
| Read-only preview transaction | 30 seconds |
| Canonical batch/compensation transaction | 20 seconds |
| Initial evidence and final stage transactions | 10 seconds |
| Database statement | 10 seconds |
| Database lock wait | 1 second |
| Idle database transaction | 15 seconds |
| Launching new forward waves | Stop at 60 seconds, using a monotonic clock |
| Forward request population | At most 2,000 facts; 25/transaction; four workers |
| Compensation request population | One receipt, at most 25 facts, atomic |

At a scheduling deadline the server launches no further waves, joins every started batch and reports committed counts/receipt IDs and remaining work. Obtain a fresh preview before resuming. A failing/locked/stale batch rolls back atomically; other completed forward batches survive with receipts. A timed-out HTTP response does not prove a database rollback and must not trigger blind retry or client-side cancellation of detached workers.

These are conservative local defaults, **not an absolute HTTP wall-time guarantee**. Pool checkout, upload, JDBC cancellation, network/commit behavior and the existing CSV/plan's nested `REQUIRES_NEW` run starts must be accounted for separately. Receipt writes add no nested transactions or connections. Proposed request/proxy/client budgets of 180/210/240 seconds are review inputs, not deployed settings or proven bounds; establish finite upload/connection-acquisition limits and validate them with actual deployed configuration before applying. Stop/reconcile on a deadline, lock timeout, unknown result, unexpected identity/history, financial residual or permission failure. Do not change production infrastructure/configuration implicitly.

### Lost response or failed final-stage acknowledgement

Stop further requests. A response/final-stage failure can occur after some canonical batches and their receipts commit. Recover evidence with the existing audited `audit.read` helper, forced read-only/repeatable-read/timeouts. Do not infer work from ingestion-run existence, which is not a commit receipt, or select only the latest matching operation.

Use the **exact approved preview SHA-256** in this metadata-only SELECT. The placeholder must be replaced locally by 64 validated lowercase hex characters, never arbitrary source text. Preserve all rows, and retain the read-only session/time metadata alongside the output. No credential/environment file is needed.

```sql
WITH plans AS (
  SELECT id, payload_sha256, payload_bytes,
         convert_from(payload_bytes,'UTF8')::jsonb AS j
  FROM raw_record
  WHERE source_system='LIGHTSPEED'
    AND fetcher_identity='lightspeed-history-recovery-plan'
    AND source_record_ref='lightspeed-history:<approved-preview-sha256>'
), batches AS (
  SELECT r.id, r.source_record_ref, r.payload_sha256, r.payload_bytes,
         convert_from(r.payload_bytes,'UTF8')::jsonb AS j
  FROM raw_record r
  JOIN plans p ON r.source_record_ref='history-batch:'||p.id::text
  WHERE r.source_system='LIGHTSPEED'
    AND r.fetcher_identity='lightspeed-history-recovery-batch'
)
SELECT p.id AS plan_raw_id, p.payload_sha256 AS plan_sha256,
       encode(sha256(p.payload_bytes),'hex')=p.payload_sha256 AS plan_bytes_valid,
       p.j->'preview'->>'sha256' AS preview_sha256,
       p.j->>'csvRawId' AS csv_raw_id,
       p.j->'preview'->'plan'->>'mode' AS mode,
       p.j->'preview'->'plan'->>'stateSha256' AS baseline_sha256,
       p.j->'preview'->'plan'->>'exportSha256' AS csv_sha256,
       b.id AS batch_receipt_raw_id, b.payload_sha256 AS batch_sha256,
       encode(sha256(b.payload_bytes),'hex')=b.payload_sha256 AS batch_bytes_valid,
       b.j->>'planRawId' AS declared_plan_raw_id
FROM plans p LEFT JOIN batches b ON b.source_record_ref='history-batch:'||p.id::text
ORDER BY p.id,b.id;
```

There may be several matching plan IDs from competing or repeated requests with one approved preview. Inspect **all** of them and all their committed batch receipts. A complete metadata query is evidence discovery only; it does not authorize compensation or establish eligibility. Zero rows, malformed data, a timeout, incomplete output, invalid hashes or missing batch receipts are holds. Do not reconstruct rollback authority from current CSV raw references or private baseline guesses. Every selected batch still goes through the binary's compensation preview and exact binding/version checks.

### Concrete approved execution/reversal sequence

1. Retain approved CSV hashes, mode/date/site qualification, fresh preview digests and original baseline/history controls. Establish the approved backup/recovery checkpoint and restore objectives. Verify the deployed receipt-enabled version, authorization and finite resource limits. Production remains a separate explicit approval.
2. For each approved forward file/mode, preview immediately before its bounded apply. Save response plan/CSV IDs and every batch receipt UUID. After partial progress, stop on failure and re-preview; never reuse a stale digest. If acknowledgement is unknown, use the read-only discovery above first.
3. Before compensation, stop further approved recovery requests and retain the exact operation/batch manifest. Do not stop ordinary ingestion implicitly. Later legitimate observations are held, not overwritten; report those exceptions for explicit review.
4. Preview each selected batch through `compensation-preview`. Review mode, exact receipt/operation binding, original baseline, current/history digest and held count. No apply when held is nonzero. Financial reversal and missing-only withdrawal are separate, explicitly selected receipt populations; reverse reviewed financial batches first, then withdraw approved missing-only batches.
5. Apply each approved batch with its fresh compensation digest. Retain intent/result receipt lineage. A failure leaves that batch unchanged; already committed compensations stay visible. Re-preview every retry; receipt-backed unchanged retry adds zero facts/versions.
6. Reconcile exact current identities, null/absence states, full nonfinancial/valid-time fields, raw lineage and historical as-of results against the pre-operation baseline. Old existing facts restored by financial reversal have new version/recording/provenance fields intentionally; original histories remain available. Newly withdrawn observations are absent now but remain visible as known during their earlier system-time interval.
7. Verify affected resolved lines/day aggregates, merchandise queries and unrelated payment/headline controls. Document held concurrent versions and all financial residuals. Never manufacture zero sales, delete raw/canonical history, reopen an old canonical row, bypass gates or restore the whole database over legitimate concurrent writes.

### Receipt-enabled rehearsal preflight timeout and measured query correction

The first receipt-enabled full rehearsal stopped **before recovery mutation**: JDBC canceled an exact-identity snapshot query when the 30-second read transaction budget expired (`SQLState 57014`, “due to user request”, rather than PostgreSQL's “due to statement timeout”). The original query always included `trading_date=:day OR source_record_ref IN(:refs)`, even when `day` was null. The fresh disposable fixture also had no table statistics after its JDBC bulk load.

A [synthetic query-plan probe](query-plan-probe.json) demonstrated both query-shape/statistics sensitivities in an isolated PostgreSQL 16 container with no network, one CPU, 256 MiB and 41,762 synthetic rows. With 1,000 bound references and forced generic prepared plans, cold statistics made both query shapes scan/filter all source rows (1,928/1,976 ms). After `ANALYZE`, the nullable-OR query still used a parallel sequential scan (2,695 ms); the exact source/ref query used the existing partial unique index (4.248 ms). A further cold-table probe with normal automatic plan selection stayed custom for six repeated executions (14–31 ms; zero generic/six custom plans). Therefore the failed JDBC statement's exact selected plan is not established: these measurements demonstrate sensitivities, not a captured failing plan or an observed production runtime. The full corrected rehearsal is the decisive validation.

The fix routes null-day snapshots to a dedicated exact source/ref query, preserving wrong-date conflict detection and leaving the existing day-or-ref repair contract unchanged. The isolated full-test fixture now runs `ANALYZE canonical_sale_item` after bulk load, before previews. No production `ANALYZE`, new index, schema change or budget increase is authorized or performed. All finite transaction/statement/lock limits remain unchanged; stale live statistics or a timeout still cause a hold requiring separate inspection. Focused checks and the full receipt-enabled rehearsal passed after this correction, as recorded below.

## Receipt-enabled full rehearsal result

[Receipt-enabled aggregate result](receipt-rehearsal-summary.json): **passed**, 845.933 test seconds; Gradle wall time **14m 17s**. All thirteen retained originals and the same private baseline were used. The complete financial, identity, history, metadata, original-byte provenance, retry and projection assertions passed unchanged: 369,517 missing facts inserted, fourteen financial successors, 411,260 current identities, 411,293 versions, zero residual discrepancies and zero empty-retry changes.

Every apply response asserted its committed batch receipt count: **14,792 receipts** across 205 bounded forward calls, plus 26 empty retry calls. The first nonempty batch in each file/mode also passed the strict receipt proof against the actual retained CSV and operation plan. Full-population compensation was not run; representative compensation, lock, stale-history and atomicity tests provide the reversal evidence. Backup/restore objectives and production rollback duration remain approval inputs.

The first receipt-enabled attempt stopped before mutation at the preview transaction budget. The corrected run used the exact-reference query and `ANALYZE` only on the disposable bulk-loaded fixture, with **no timeout increase**. Synthetic plan evidence is qualified above; the exact failed JDBC plan was not captured. The private XML is `/tmp/goldys-lightspeed-private-20261202c/receipt-full-rehearsal-report.xml`. This passing local run does not attest deployed configuration, independent monthly controls, company association or source completeness.
