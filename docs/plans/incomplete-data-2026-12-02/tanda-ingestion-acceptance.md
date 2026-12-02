# Isolated Tanda ingestion-path regression

Local test-only extension of the complete held release candidate `a9ec4e63`, in
`/tmp/goldys-tanda-ingestion-acceptance`. No guard fragments were copied onto main.

`TandaIngestionPathIntegrationTest` covers the registered real connector through
`IngestionService`, its asynchronous runner and durable raw sink, capture proof,
publication, canonical/projected facts and authenticated connector-status API.
Vendor transport, a synthetic temporary token, the calendar and a one-day history
window are substituted.
The owner session uses real test-account creation and email/password login.

Three cases cover accepted fresh observations (including a missing-finish shift and
unknown projected cost), V127-style legacy facts without source/team revision
metadata, and publication disabled through application configuration. The latter
two require HELD capture, retained byte-identical pages, PARTIAL status and useful
`TANDA_PUBLICATION_HELD` details. Legacy fact and projection snapshots must remain
unchanged. The disabled case must publish no facts or membership.

The legacy seed deliberately uses the real successful ingestion path and then
removes only the three V128 metadata fields in the disposable test database. It
models V128's treatment of existing V127 facts; it is not an upgrade-timing or
populated production migration rehearsal.

The author and independent reviewer did not execute tests. The coordinator observed
a successful focused PostgreSQL run: 52 tests, zero failures/errors/skips (the three
new path cases plus 49 architecture checks). The full `test spotlessCheck` gate subsequently passed in 8m 11s: 2289 tests
discovered, 2281 passed, zero failures/errors, eight opt-in skips across 457 suites.
Coordinator commands:

```sh
./gradlew test --tests '*TandaIngestionPathIntegrationTest' --tests '*TandaPublicationDisabledPathIntegrationTest'
./gradlew test spotlessCheck
```

These are synthetic PostgreSQL regressions, not owner-session operational acceptance
or vendor completeness/revision/deletion assurances. Ordinary legacy publication,
historical retrieval/bootstrap/compensation, migration/resources and payroll acceptance
retain the holds in [the release review](release-tanda-review.md). No source requests,
production changes, publication or deployment are authorized by these tests.


## Independent ingestion-path review

Independent read-only review found no required code finding. The registered
`TandaConnector` runs through the real `IngestionService`, asynchronous runner,
durable raw sink, capture proof, publication and projection. The transport mock
answers the expected request paths and fails unexpected requests; the synthetic
token is a temporary 0600 file. Scheduling and optional replay paths are disabled.
No live Tanda transport, source credential or production operation is used.

The owner session comes from a real test account and email/password login. Status
assertions use the actual authenticated `GET /api/connectors`; the unauthenticated
request requires 401. The fresh case checks published facts/membership and missing
worked cost propagation. Both held cases check exact retained bytes, HELD capture,
PARTIAL run and useful failure detail. The legacy case snapshots all persisted
canonical and projected row fields after removing the three V128 metadata fields,
then requires unchanged snapshots following the held capture. Its earlier successful
capture and receipts remain synthetic setup; this does not reproduce an actual
V127-populated migration or establish vendor completeness.

## Independent quality-delta review

The [advisory report](tanda-ingestion-quality.txt) contains eight
findings: three duplication gates and five new-symbol findings. Its gate remains
non-clean; no suppression, baseline acknowledgement or code rewrite was applied.
Each finding was inspected against the named source bodies:

| Finding | Assessment |
| --- | --- |
| `assertHeldStatus` / `dashboardDocumentSchemaIsV2ClosedAndVersioned`, 87 tokens | Both use repeated AssertJ/JSON traversal syntax, but one checks authenticated Tanda publication health and the other validates the dashboard JSON schema. Their inputs, expectations and failure diagnoses differ. A shared helper would couple unrelated contracts; retain the focused assertions. |
| `assertHeldStatus` / `withdrawingTaxAssumptionWithholdsRatesButRetainsSourceCosts`, 76 tokens | The shared shape is sequential assertions. The weekly-report test checks money and null COGS outputs; the Tanda helper checks status and classified hold detail. No shared business operation or duplicated implementation was found. |
| `facts` / `snapshot`, 18 tokens | Both query PostgreSQL JSON snapshots. The CTB helper deliberately excludes structural/version fields and limits to current facts; the Tanda helper compares every persisted field of every row to prove no mutation. Combining them would obscure these different preservation contracts. |
| `disabledPublicationRetainsOrdinaryCaptureAndReportsPartialWithoutFacts`, dead-code | JUnit `@Test` entry point discovered by the focused run; it asserts the configured publication-disabled path. Static absence of ordinary callers does not make it unused. |
| `freshPopulationPublishesAndAuthenticatedStatusReportsSuccess`, dead-code | JUnit `@Test` entry point discovered by the focused run; it verifies the real accepted-publication/status path. |
| `legacyV127FactsHoldFreshCapturePreserveFactsAndSurfacePartialStatus`, dead-code | JUnit `@Test` entry point discovered by the focused run; it verifies held legacy state and unchanged facts/projection. |
| `prepareIsolatedTransportAndOwner`, dead-code | Inherited JUnit `@BeforeEach` lifecycle method supplies isolated transport, database reset and authenticated owner setup for the executed cases. It is invoked by the test framework. |
| `TandaIngestionPathSupport`, verbosity 150 / bar 60 | The support class groups explicit scheduling controls, synthetic transport responses, real owner login, asynchronous completion and database/status assertions for three related acceptance cases. It changes no production interface. This is test-maintenance weight, especially reflection-based transport replacement, but no unnecessary production abstraction or confirmed correctness issue was found. Revisit a dedicated test transport seam if more acceptance scenarios need the same setup. |

The duplication gates therefore remain visible advisory findings, with reviewed
reasons to retain the local test helpers. The observed focused execution establishes
test discovery and those assertions on disposable PostgreSQL. The subsequent
full-suite and formatting gate also passed; neither establishes operational,
payroll or historical-recovery acceptance.

## Final local verification

The full suite ran after the main reliability suite, with Java25/Gradle9.5.0,
PostgreSQL16 Testcontainers, offline dependencies and one Gradle worker. Its explicit
environment disabled connector scheduling/SFTP/Tanda sync and supplied no inherited
source credentials, recovery flags or live LLM model. No production or vendor access
was performed. [Exact results and skipped cases](tanda-ingestion-results.json)
record the observed full gate. The eight skips cover live CTB access, retained
CTB/Lightspeed rehearsals and live LLM evaluations outside this task's scope.

Documentation link/requirement/skill-discovery checks and `git diff --check` passed.
The three automated quality gates remain flagged and reviewed above. No tests were
weakened, thresholds changed or findings suppressed. No CI, deployment or original
source-field fidelity was verified.

Delivery is one local test/documentation commit on `codex/tanda-ingestion-acceptance`,
parent a9ec4e6370c4b7c987518f12ce82bf5d6bdf4076. It requires the complete held
candidate and is not an independently releasable guard implementation for main.
No production implementation or migration was changed by this test extension.
