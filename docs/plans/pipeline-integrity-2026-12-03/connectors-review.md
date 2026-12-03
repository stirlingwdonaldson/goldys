# Independent connector review

Verdict: REQUEST CHANGES. Reviewed commits eb94f88e, 2462e24a and 5738f05a against 1307122d, read-only. No implementation edits or test execution. Read AGENTS.md, portable review/persona, architecture invariants/current-state, system-context, PRD/SRS and source-access/matching guidance. The running-summary tool is unavailable in this agent's tool catalogue.

## Required: retain byte-distinct OpenTable responses before semantic deduplication (#1)

`backend/src/main/java/com/goldys/platform/connectors/opentable/OpenTableApiConnector.java:339-345` still calls `sameContent` before the raw sink. `sameContent` parses the current response at lines 357/368 and removes request metadata. If the response differs only by request ID/timestamp, its original bytes never reach raw storage. Callers then parse the new bytes while assigning the earlier raw UUID (reservation lines 174/191; equivalent review/menu paths). This violates the explicitly requested received-bytes-before-validation and persisted-evidence provenance contract. It also leaves repeat runs with no acquisition receipt when every response normalizes to prior content. This is an existing optimization left incompatible with the requested fix, not a newly introduced optimization.

Fix: capture every byte-distinct response through the existing sink before parsing/deduplication, and parse bytes corresponding to the returned UUID; retain canonical-level no-op behavior. Any exact-byte reuse must still satisfy the received-observation/run-evidence contract. Add two fetches differing only in meta-data/meta request fields and assert both original bodies remain, plus correct raw provenance; exercise all datasets and repeated malformed/saturated responses.

## Required: classify retained saturated reservation parents (#1)

`OpenTableApiConnector.java:175-189` now retains a saturated parent but returns after successful child publication without recording an explicit truncated/incomplete parent outcome. The raw parent only has RAW_STORED evidence, indistinguishable in pipeline outcomes from a complete raw-only response. A successful overall child fetch is valid, but cannot establish that the retained parent was complete; the requested explicit rejected/truncated evidence outcome is missing. The revised `fullWindowIsRetainedAndSplitBeforeCanonicalization` test checks storage/counts only.

Fix: attach a raw-specific incomplete/truncated qualification/outcome through existing ingestion mechanisms (without widening the source connector port unnecessarily), preserving successful child publication and avoiding falsely presenting the parent as complete. Test the durable parent outcome separately from children; one-day saturation must remain terminal incomplete with no parent facts published.

## Required: preserve raw references for OpenTable rejected/schema failures (#1)

`OpenTableApiConnector.java:328-332` ignores the UUID returned by the rejected-response sink; `OpenTableApiClient.send` subsequently throws generic status/type exceptions with no raw reference. Successful-status responses with malformed/schema-invalid bodies likewise store a raw UUID but most error branches discard it (reservation one-day saturation lines 177-183, readTree 397-406, review missing-schema, menu missing-schema). Unlike CTB and premature-empty reviews, operator failure records do not identify the retained exchange. A dataset may have many stored pages/retries in the same run, so a run ID alone does not identify the failed evidence.

Fix: bind safe failures to the received raw UUID(s), including HTTP retry exhaustion and non-JSON responses, without source content or parser causes. Add rejected 403, repeated 429/5xx, 200 non-JSON, malformed JSON, schema-invalid reviews/menu and saturated-day tests asserting durable failure detail references the exact retained records and leaks no marker.

## Additional implementation concern

CTB consumers still convert `page.json()` back to UTF-8 instead of handing the validated `page.bytes()` to domain parsers (`CtbConnector.java:228,277,344,383,430`; `CtbStocktakeRefresh.java:34,77`; backfill `readIds` receives String). Raw persistence itself is byte-faithful and malformed UTF-8 is rejected at page validation, so I did not establish ordinary UTF-8 data corruption. However, this does not implement the requested parse-original-persisted-bytes path; Jackson byte parsing can also auto-detect non-UTF-8 JSON which the later forced UTF-8 conversion cannot preserve. Prefer original page bytes in parsers and a clear supported encoding boundary. No real source encoding change is asserted.

## Checks with no additional confirmed defect

SFTP: durable run starts before list; stages are safe metadata; independent file continuation remains; per-file ingestion handles raw/canonical idempotency and cooldown; archive failures remain retryable. Poll counts intentionally represent acquisition, not publication. A cooldown-only poll can be SUCCESS while prior file processing remains held; author documents this acquisition scope, so not reported as a false readiness bug.

Reviews: empty 20/30 continuation now throws CONNECTOR_INCOMPLETE after storing page; prior canonical progress survives. Keeping meta.totalCount in content digest prevents that completeness evidence being dropped by normalized comparison, but does not solve the first finding.

Projection queues: synchronized pending/inflight/failed set transitions preserve enqueue-during-recompute, avoid duplicate in-flight dates and retain failed count during retry. Existing generic metrics endpoint is application permitAll; newly exposed data is fixed-domain counts only. No auth changes or freshness claims were found. Tests cover reentrant enqueue, but do not execute a real multi-thread race; no race defect established by inspection.

CTB failure validation removes response body logging, body prefixes and Jackson causes; new marker tests cover raw retention and durable safe failure details. Source response content-type is still operator-visible metadata; no real sensitive header content assumed. No write-back endpoints introduced.

## Verification and limits

Inspected changed tests before production paths and read author's executed-check ledger; author reports 110 focused tests passing plus compile/Spotless. Those are author results, not independently executed here. No heavy suites, database, source network, production, environment/credential files or external messages were used. Reviewed all changed CTB main/detail/stocktake consumers, OpenTable datasets/retry path, connector runner/sink, SFTP poll/file handling and projection queue/metrics code. Did not independently establish live source completeness, real-source reliability or completed-week operational acceptance; full backend combined verification remains root-owned. Scope does not alter other domain replay/recompute semantics, permission gates or permanent no-write-back boundary.

# Re-review of b96885d5

Verdict: APPROVE for the reviewed connector scope. All three required findings and the additional CTB original-byte concern are resolved; no new actionable defect was identified.

- Every OpenTable response now reaches the sink, including exact repeats and metadata-only changes. StoredPayloads and semantic raw deduplication are removed. Canonical inputs use the raw UUID returned for their exact observation; all four datasets use the same storage boundary before parsing.
- Saturated reservation parents receive raw-specific CONNECTOR_TRUNCATED qualifications through existing ingestion tracking. Successful children publish using their own raw IDs; parent rows never publish. The run correctly remains qualified/PARTIAL, with no claim of complete parent evidence.
- Rejected status/type exchanges, retry exhaustion, schema/parser failures and one-day saturation reference their own retained UUIDs. Rejected attempts remain separately qualified even when retry succeeds. Earlier retry UUIDs also survive a subsequent browser failure. Parser source messages/causes are removed from these operator failures.
- CTB main/detail/stocktake consumers now pass original page bytes to domain parsers. Validation strictly decodes UTF-8 after persistence; malformed encoding and unsupported UTF-16/32 reject while retaining exact bytes, and a UTF-8 BOM is accepted without changing raw evidence.
- Reviewed configuration/caller removal, existing qualification completion semantics, strengthened unit regressions and new PostgreSQL integration tests. No source write-back, permissions changes, generic source-port widening or other-domain replay/recompute behavior was introduced.

Independent executed command (backend directory):
`./gradlew --no-configuration-cache fastTest --tests '*OpenTableApiConnectorTest' --tests '*OpenTableApiClientTest' --tests '*CtbRawCaptureTest'`

Observed BUILD SUCCESSFUL in 13s. XML totals: 88 tests, 0 failures/errors/skips: OpenTableApiConnectorTest 25, OpenTableApiClientTest 7, CtbRawCaptureTest 7, plus 49 automatically included architecture checks. Initial sandbox attempt failed before execution because the default Gradle wrapper lock was read-only; authorized narrow rerun with tool escalation completed successfully. No implementation edits were made.

Not independently executed: new PostgreSQL integration suites, full backend gate, real-source/production/browser/SFTP access or completed-week operational acceptance. Author reports the PostgreSQL suites passed; root owns final combined verification. Increased raw retention and conservative PARTIAL outcomes for recovered rejected/truncated observations are intentional evidence behavior. Projection gauges remain process-local and do not certify source freshness or restart readiness.
