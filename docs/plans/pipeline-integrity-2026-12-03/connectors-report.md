# Connector findings implementation ledger

Worktree: `/tmp/goldys-pipeline/connectors`; task branch `codex/pipeline-connectors`; base `1307122d`.
Root performed required remote preflight. Local preflight observed clean main at base before branching. No push, merge, deployment, external source requests, production actions, credentials or real environment files.

## Findings

- **1 — confirmed, implemented and locally verified; independent review pending.** CTB HTTP data responses now remain bytes in `CtbPage`; all main connector, stocktake refresh and detail-backfill acquisitions call persist before validation. Failures carry restricted raw UUIDs. Validation reads original bytes, rejects malformed UTF-8/JSON and empty bodies. Successful canonical parsers still see the validated UTF-8 JSON. OpenTable datasets store before row-count/JSON parsing; saturated windows remain evidence while only complete children publish; a saturated one-day response fails. The API client also captures every received rejected/retried HTTP response through a callback before status/type rejection. No ingestion port widening and no source write-back.
- **5 — confirmed, implemented and locally verified; independent review pending.** CTB SFTP opens a durable acquisition poll before list/download. Safe stage-specific list/download/retry-check/processing/archive failures are persisted; independent files continue. Poll completion derives FAILED/PARTIAL from acquisition counts and failures, separately from each file's existing raw-backed processing run. Existing ingestion idempotency remains authoritative; acquisition SUCCESS does not claim canonical/projection readiness.
- **9 — confirmed, implemented and locally verified; independent review pending.** Empty reviews before advertised totalCount throws CONNECTOR_INCOMPLETE after retaining the page, preserving earlier canonical progress. Review completeness metadata is retained in every raw response; semantic raw deduplication was removed in the independent-review revision below. Synthetic regression: first 20/30 then empty; existing zero-total/default and normal 25+5 pagination tests remain.
- **12 — confirmed, implemented and locally verified; independent review pending.** Removed CTB failure-body logging and body prefixes from operator messages; non-JSON diagnostics contain endpoint/status/content-type/length. Parse failures drop source-bearing Jackson causes. Raw-backed failures append restricted record UUID. Unit/integration tests inject PRIVATE_SOURCE_MARKER and assert absence in messages and durable details/stack traces while asserting original bytes survive.
- **14 — bounded observable distinction implemented and locally verified; independent review pending.** Existing deferred queue tracks pending, in-flight and failed dates. Existing Micrometer/Prometheus scrape boundary exposes `goldys.projection.pending`, `goldys.projection.inflight`, `goldys.projection.failed` tagged by domain (sale_items, reservations, deleted_sales, payments). A failure remains counted through retry until successful completion; no false idle while processing; concurrent enqueues survive. ConnectorHealthService documents acquisition/processing scope; Trust UNKNOWN remains unchanged. These are process-local gauges for four asynchronous queues, not durable per-run completion, all-domain readiness or source freshness. Startup/restart readiness remains outside this bounded observability slice.

## Executed verification

- Initial focused `./gradlew fastTest --tests '*CtbClientTest' --tests '*CtbSftpPullTest' --tests '*OpenTableApiConnectorTest' --tests '*CtbConnectorTest' --tests '*CtbStocktakeRefreshTest' --tests '*CtbDetailBackfillConnectorTest' spotlessApply`: initial compile found constructor callers; repaired while preserving original CtbSftpPull constructor. Next attempt exposed known Spotless configuration-cache stale error; subsequent commands use `--no-configuration-cache`.
- Focused 131 tests: 3 obsolete discarded-response expectations failed; updated to expect retained evidence.
- Expanded focused 144 tests: 1 empty-body test failed because Jackson returns MissingNode; corrected explicit empty-body validation. Remaining 143 passed in that observed run.
- Broad command: `./gradlew --no-configuration-cache test --tests '*Ctb*' --tests '*OpenTableApi*Test' --tests '*SftpIngestionIntegrationTest' --tests '*SupplierInvoiceIdentityIntegrationTest' --tests '*PullResponseEvidenceIntegrationTest' --tests '*DebouncedProjectionFlusherTest' --tests '*ArchitectureBoundariesTest' spotlessApply`: **321 tests completed, 2 failed, 4 skipped**. Only failures were CtbClientRetryTest's two eager-validation expectations, now changed to persist-before-validation. This run completed normally (no cancellation). New PullResponseEvidenceIntegrationTest **3/3 passed**, SftpIngestionIntegrationTest **3/3 passed**, DebouncedProjectionFlusherTest **4/4 passed**, CtbRawCaptureTest **5/5 passed**, CtbStocktakeParserTest **17/17 passed**, CtbRecipeDefinitionParserTest **4/4 passed**.
- Final corrected narrow command: `./gradlew --no-configuration-cache spotlessApply test --tests '*CtbClientRetryTest' --tests '*CtbClientTest' --tests '*CtbRawCaptureTest' --tests '*CtbSftpPullTest' --tests '*OpenTableApiConnectorTest' --tests '*SftpIngestionIntegrationTest' --tests '*PullResponseEvidenceIntegrationTest' --tests '*DebouncedProjectionFlusherTest' spotlessCheck`: **BUILD SUCCESSFUL, 110 tests, 0 failures/errors/skips**, 2m40s. This executes every new trigger regression and both new/extended PostgreSQL integration suites.
- Final import-only cleanup command: `./gradlew --no-configuration-cache spotlessApply compileJava spotlessCheck`: **BUILD SUCCESSFUL**, 14s.
- `git diff --check`: passed before local commits. Root will perform the full `./gradlew test spotlessCheck` integrated gate once reviewed, avoiding parallel heavy suites on this production-sharing VM.

## Evidence inventory / limits

Inspected committed real-source CTB recipe fixture README: sanitized response-only captures, not credentials or original production ledger. Inspected committed live stocktake test: 30 headers, 443 unique lines for stocktake 40, line-value sum 29722.104716666666546; the broad connector gate executed this test successfully. These expectations establish consistency of approved retained sample fixtures, not source completeness. Independent Python inspection of committed JSON/gzip source envelopes counted 30 headers, 443 received detail rows, 443 distinct IDs, 0 duplicates, 0 missing qtyCount, 0 missing stockDesc, 0 missing stocktakeDetailCost; decimal source subTotal sum 29722.104716666666546 agrees with the executed parser expectation. No new canonical identities were published by this fixture parser test.

Optional `GOLDYS_CTB_RETAINED_DIRECTORY`, `GOLDYS_CTB_WASTE_SANITIZED_DIRECTORY` and `LIGHTSPEED_EVIDENCE_CSV` mechanisms are conditional. No environment files were read, no optional source path assumed, and no optional-test execution is claimed. Synthetic malformed/saturated/partial-delivery regressions are synthetic, not real-source reliability measurements. No completed-week source-to-export operational acceptance check is established by these connector changes.

## Review / commits

Independent reviewer requested changes in `/tmp/goldys-pipeline/connectors-review.md`; author addressed the required findings in the revision described below. Independent re-review remains pending. Local atomic commits:

1. `eb94f88e` — Retain pull response bytes before validation and classify incomplete reviews (#1/#9/#12).
2. `2462e24a` — Record durable SFTP acquisition polls and stage-specific failures (#5).
3. `5738f05a` — Expose deferred projection queue counts separately from acquisition health (#14).

All remain local/unpublished. Root owns independent review and integrated full-backend gate. No PR/push authorized or performed.

Application SecurityConfig currently permits `/actuator/prometheus` without application authentication. This patch changes no access configuration and adds only four low-cardinality domain labels and queue counts; no deployment perimeter/access assertion is made.

## Skipped / remaining risk

Full unrestricted backend test gate is delegated to root's integrated tree, not claimed from these focused runs. Frontend checks are inapplicable: no frontend/API DTO changes. No repo documentation or skills were edited; ops/agents/check.py not run. No current upstream API, production, authenticated browser, SFTP drop or completed-week operational acceptance was exercised. Expanded raw retention deliberately adds records for previously discarded HTTP failures/saturated windows and detail-backfill headers. Projection gauges reset on process restart and cannot establish per-run or all-domain readiness. Independent reviewer must inspect all three commits before these findings are considered complete.

Applied project recipe: `.claude/skills/new-connector/SKILL.md`, plus repository invariants and source/matching references. No ingestion port widening, permissions changes, source write-back or new schema.

## Independent-review revision

Reviewer returned REQUEST CHANGES for three OpenTable gaps and a CTB original-byte concern. All required changes were implemented:

1. Removed semantic and exact-byte raw deduplication entirely. Every received OpenTable observation now reaches the sink before parsing, and each canonical input carries its own raw UUID. Removed obsolete StoredPayloads dependency and corrected connector documentation. Canonical fact-level no-op behavior remains delegated to existing canonical services.
2. Saturated reservation parents receive durable `CONNECTOR_TRUNCATED` qualifications identifying their raw UUIDs, using existing IngestionService.recordQualification. Complete child windows still publish; parent rows never publish. The owning acquisition run remains PARTIAL when qualifications exist. PARSED/FAILED is deliberately not used for syntactically valid but incomplete parent JSON.
3. Rejected client callback returns retained raw UUIDs; auth/status/type failures and retry exhaustion reference the exact retained exchanges. Parser/schema, one-day saturation and pagination-cap failures also carry raw IDs; browser failure after earlier retries preserves earlier raw references. Parser causes/source strings are excluded from operator details. Rejected responses receive durable raw-linked `CONNECTOR_HTTP_REJECTED` qualifications even if a later retry succeeds.
4. CTB revenue, sale-item, link, wastage, stocktake and detail-header parsers now receive original page bytes directly. Validation enforces strict UTF-8 after persistence, supports an optional UTF-8 BOM without changing retained bytes, and explicitly rejects malformed UTF-8 or UTF-16/32 JSON rather than relying on Jackson auto-detection followed by UTF-8 reinterpretation.

Observed review verification:

- `./gradlew --no-configuration-cache spotlessApply test --tests '*OpenTablePullEvidenceIntegrationTest' --tests '*OpenTableApiConnectorTest' --tests '*OpenTableApiClientTest' --tests '*CtbRawCaptureTest' --tests '*CtbClientTest' --tests '*CtbConnectorTest' --tests '*CtbStocktakeRefreshTest' --tests '*CtbDetailBackfillConnectorTest' --tests '*PullResponseEvidenceIntegrationTest' spotlessCheck`: **BUILD SUCCESSFUL, 161 tests, 0 failures/errors/skips**, 1m17s. New OpenTable PostgreSQL evidence suite passed **9/9** (byte-distinct metadata observations in two runs, raw-specific parent qualifications, rejected 403/429/503, 200 HTML, malformed JSON, invalid review/menu-item schema with exact safe raw references).
- `./gradlew --no-configuration-cache spotlessApply fastTest --tests '*OpenTableApiConnectorTest' --tests '*OpenTableApiClientTest' spotlessCheck`: **BUILD SUCCESSFUL, 81 tests, 0 failures/errors/skips**, 15s. Includes browser failure after rejected retry and repeated malformed/saturated observations.
- `./gradlew --no-configuration-cache spotlessApply fastTest --tests '*OpenTableApiConnectorTest' spotlessCheck`: **BUILD SUCCESSFUL**, 12s, after strengthening assertions that only complete children publish with their own retained raw associations.
- `python3 ops/agents/check.py`: passed; 929 local targets, 19 hashes, 217 dispositions, 18 skills, 32 installed hashes. No workflow instruction changes.

Raw retention grows on every sync, including unchanged response metadata and exact repeats; this is an intentional consequence of the requested received-observation evidence contract. Upstream completeness remains unverified. Final BOM regression result and revision commit recorded below.

Final CTB encoding command: `./gradlew --no-configuration-cache spotlessApply fastTest --tests '*CtbRawCaptureTest' spotlessCheck`: **BUILD SUCCESSFUL, 56 tests (7 CtbRawCaptureTest + 49 automatically included architecture checks), 0 failures/errors/skips**, 12s. Valid UTF-8 BOM retained exactly; malformed encoding and UTF-16 rejected only after byte-faithful persistence. `git diff --check` passed. Local revision commit `b96885d5` addresses all review findings; all changes remain unpublished. No active test sessions remain.
