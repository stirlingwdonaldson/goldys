# Independent Tanda local acceptance review — 2 December 2026

Review target: `TandaConnectorAcceptanceIntegrationTest` in the isolated local
acceptance worktree based on `a9ec4e63`. Reviewer is independent of the test
implementer. Scope is synthetic local tests and documentation only. This review
neither authorizes nor performs source requests, publication/recovery of real
data, production operations, push, merge or deployment.

## Review disposition

**APPROVE by independent inspection after T-A1 correction; no required finding
remains.** The real-path and status assertions address the behavioral gap identified
in the earlier [release review](release-tanda-review.md), subject to observed
execution and the coordinating session's required checks. This is not an execution
attestation or an operational release approval.

## Resolved required finding T-A1 — establish the prior resolved figure

`seedLegacyState()` inserts one V127-compatible canonical WORKED fact and invokes
the real projector, but initially did not assert the resulting projection. Both
tests snapshot the resulting rows and compare them after failure. If projection
seeding or its query silently yielded no row, an empty before/after comparison
could pass without proving that a prior published figure survives.

The implementer added assertions after recomputation for exactly one canonical row
and one resolved row with the expected date, native team label, six actual hours
and 180 actual cost; scheduled hours/cost must remain null. Independent re-review
confirmed these assertions and the retained full-row equality checks after each
run. **Resolved.** This was a test-proof gap, not an observed production defect.

## Real connector and publication path

The test configuration replaces the named `tandaConnector` bean with a real
`TandaConnector` using a real `TandaClient`. Only the transport `HttpClient` and
its returned `HttpResponse` objects are Mockito doubles. The test uses a generated
0600 synthetic token file and a fixed venue clock; it reads no real token.
`IngestionService`, its registered connector map, `ConnectorRunner`, sink,
`RawPayloadService`, receipt verifier, canonical publication service and projector
remain real Spring components. PostgreSQL comes from the shared PostgreSQL 16
Testcontainers configuration.

The legacy case starts through authenticated HTTP `POST /api/connectors/TANDA/run`
with CSRF, then waits for the actual asynchronous run to commit its terminal
status. Its synthetic response includes the same worked identity as the seeded
unordered legacy fact, plus a new roster observation. The specific legacy-ordering
message therefore establishes that mapping and canonical publication validation
are reached rather than a mocked publication hold.

The test requires every planned request, all retained response bytes, byte lengths,
recomputed SHA256 values, receipt hashes/request references and raw source/run
lineage. It asserts a completed HELD receipt with the detailed legacy-ordering
qualification, a PARTIAL run and status failure type `TANDA_PUBLICATION_HELD`,
unchanged full canonical/projection snapshots, unchanged null legacy metadata and
zero published receipt members. The snapshots include version/timestamp columns,
so supersession or projection replacement cannot hide behind equal totals.

The first focused execution reportedly caught a test expectation mismatch between
the receipt's detailed qualification and the run's classified failure type. The
corrected assertion matches the real canonical guard's durable detailed reason;
the operator status assertion retains the separate failure code. Inspection of
both production writers confirmed this distinction. The HTTP request collection
also uses `CopyOnWriteArrayList` across the asynchronous runner/test boundary.

## Authenticated operator status and pre-persistence failure

Both cases create and log in a synthetic owner using the real authentication
endpoint. Anonymous connector status reads must return 401. The authorized status
read uses `GET /api/connectors` and selects `tanda-api`; its lowercase terminal
status, failure count, classified failure type and useful operator message must
match the real run. No application/status DTO or permission service is mocked.

The second case makes the real client receive HTTP 401 on the initial locations
request. It requires FAILED rather than PARTIAL, zero persisted raw pages/count,
an empty HELD receipt qualified `TANDA_TOKEN_REJECTED`, no receipt/run linkage
(linkage is established only when a first raw page is retained), unchanged full
canonical/projection snapshots and zero published members. The status endpoint
must expose the HTTP 401/token-access diagnosis.

## Verification limits and remaining holds

This reviewer inspected code and assertions only and ran no tests, build,
database session or source retrieval. Execution, formatting and the required full
backend gates belong to the implementing/coordinating session; its observed
results must be recorded separately.

The implementer reported the final focused run passed, and this reviewer inspected
the resulting JUnit XML: **two tests, zero failures, zero errors, zero skips** for
`TandaConnectorAcceptanceIntegrationTest`. This is inspection of another session's
execution artifact, not an independent rerun. The coordinating full suite and
Spotless result were pending when this report was finalized; see the
[local acceptance record](tanda-local-acceptance.md) for their final observed status.

These are local synthetic acceptance tests. They do not rehearse a populated
V127-to-V128 upgrade or its lock/storage timing, demonstrate vendor revision,
pagination/deletion/population guarantees, establish complete payroll semantics,
exercise the lifecycle recovery/publication race, or authorize a guarded rollout.
Ordinary legacy publication remains deliberately held; historical retrieval,
bootstrap/compensation and payroll acceptance retain their separate holds.
