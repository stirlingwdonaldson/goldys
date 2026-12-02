# Tanda connector-to-status local acceptance — 2 December 2026

This closes the synthetic full-path regression gap identified in
[the independent Tanda review](release-tanda-review.md#ordinary-capture-runner-status-and-api-check)
and [release readiness step 6](release-readiness.md#concrete-rollout-plan--not-executed).
It is local software evidence, not rollout, vendor semantics, payroll completeness,
legacy bootstrap or historical publication approval.

## Scope and isolation

Work is based on `a9ec4e63` in `/tmp/goldys-tanda-local-acceptance`, branch
`codex/tanda-local-acceptance`. The new backend integration test, this report and the
[independent review report](tanda-local-acceptance-review.md) are owned by this change. No production implementation, migration, permission seed,
connector port or source policy changes are required.

[TandaConnectorAcceptanceIntegrationTest](../../../backend/src/test/java/com/goldys/platform/connectors/tanda/TandaConnectorAcceptanceIntegrationTest.java)
runs the actual `TandaConnector`, `TandaClient`, `IngestionService`, asynchronous
`ConnectorRunner`, sink/raw persistence, capture verifier, canonical publication
guard, projector and connector application/controller surfaces. Only the HTTP
transport responses are mocked. The fixed HTTPS/GET requests receive synthetic
observations; no real source request or credential is used. The token file contains
a generated test-only value, and the owner account/password are disposable test
fixtures. The database is the existing PostgreSQL 16 Testcontainers configuration.

The full Flyway schema is applied to an empty disposable database. A fact compatible
with the V127 legacy shape is seeded with all three V128 revision/team fields null,
and the real projector builds its prior daily figure. Both tests assert the initial
canonical/projection rows exist and carry actual hours `6`, actual cost `180` and
unknown scheduled values. This is representative legacy-state acceptance, not an
upgrade rehearsal or production resource/timing measurement.

## Legacy hold and retained evidence

A session is created through the real email/password login filter. Owner-authorized
`POST /api/connectors/TANDA/run` starts the real asynchronous capture; the test waits
for its committed terminal run and reads `GET /api/connectors` in that session.
An unauthenticated status request is separately rejected.

All eight planned responses are retained, including locations, teams, users,
three roster windows, leave and worked shifts. The synthetic roster has a new
identity; the worked observation proposes changing the seeded legacy identity.
The regression requires:

- A `HELD` receipt bound to the actual run, completed timestamp, and exact durable
  qualification `Legacy facts have no source revision ordering`.
- A `PARTIAL` ingestion run and a status response with `partial`, one failure,
  `TANDA_PUBLICATION_HELD`, and an operator message naming the legacy-ordering hold
  and preservation of published facts.
- Every planned response/request in order, byte-identical raw payloads including
  whitespace, SHA-256 and byte-length agreement, matching receipt request/hash and
  actual run/source provenance.
- Complete before/after equality of canonical versions and resolved rows, including
  their timestamps, null legacy metadata, and zero capture members. The new roster
  identity cannot leak through alongside the held legacy correction.

## Failure before persistence

The fake transport returns HTTP 401 for the first locations request. The real client
classifies this as `TANDA_TOKEN_REJECTED`; no successful response reaches the sink.
The regression requires `FAILED`, persisted count zero, zero raw records for that
run, an empty `HELD` capture with the classified qualification, and no page/member
receipts. Its capture cannot bind an ingestion run without a retained page, so the
capture run ID is correctly null. The owner status read requires `failed`, one
failure, the classified type, and a useful HTTP 401/access message. The prior
canonical/projection snapshots and null legacy metadata remain unchanged.

## Verification

The final focused run passed **two tests, zero failures/errors/skips** in **42s**.
Java 25 and the committed Gradle 9.5.0 wrapper ran offline with two workers and
synthetic disabled-runner configuration from `/tmp/tanda-guard-test.properties`.
The invocation used `spotlessApply test --tests
com.goldys.platform.connectors.tanda.TandaConnectorAcceptanceIntegrationTest`.
Log: `/tmp/goldys-tanda-local-focused-final.log`; XML is in
`backend/build/test-results/test`.

The [independent reviewer](tanda-local-acceptance-review.md) approved the corrected
test by inspection with no remaining required finding, and inspected the passing
focused JUnit XML.

The required full backend `test spotlessCheck` passed in **8m13s** with the same
Java 25 / Gradle 9.5.0 / offline / two-worker synthetic configuration. Actual JUnit
XML totals: **456 suites, 2,288 tests; 2,280 passed, eight skipped, zero failures
or errors**. Both new acceptance tests passed in that full run. Full log:
`/tmp/goldys-tanda-local-full.log`; XML: `backend/build/test-results/test`.
No additional heavy run followed these successful checks.

The eight skips are the existing gated live LLM evaluation, invoice PDF LLM
evaluation, retained Lightspeed report parser coverage, full Lightspeed history
rehearsal, retained CTB capture rehearsal, retained CTB waste rehearsal, and both
live CTB recipe access tests. No live/private input configuration was enabled.
No frontend code changed, so frontend checks were not run.

Final documentation checks passed: **869 local link targets, 19 source hashes,
217 requirement dispositions, 18 skills and 32 installed hashes**. Both cited
release-document anchors were manually checked. The final staged diff passed
`git diff --cached --check`. The coordinating session performed its remote Git
preflight before creating this worktree; an additional implementer refresh was
rejected by automatic approval review as excluded external retrieval and was not
retried. This result is locally verified, not published or CI-verified.

The initial focused run executed two tests: the HTTP 401 case passed; the legacy
case reached the intended guard and failed only because its assertion expected the
failure code instead of the receipt's specific legacy-ordering qualification. That
expectation was corrected and the fixture gained an explicit nonempty prior-figure
assertion following independent review.

## Limits retained

No real vendor access, retained private samples, live source control, production
session/database/configuration, recovery, historical replay, push, merge or deployment
was performed. The synthetic observations exercise the existing mapper's schema;
they establish no new vendor timestamp, snapshot, pagination or deletion guarantee.
The test does not rehearse V127→V128 migration, publication-disabled configuration,
resource limits, concurrent installation lifecycle or an actual browser UI. Existing
ordinary-publication, legacy bootstrap, historical and payroll holds remain intact.
