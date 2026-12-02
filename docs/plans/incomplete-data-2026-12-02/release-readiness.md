# Bounded release readiness — 2 December 2026

Candidate base: `1325202e`; release work is isolated in `/tmp/goldys-release-readiness`,
branch `codex/release-readiness`. Local changes, tests, documentation and commits only.
No push, deployment, source retrieval, production mutation or historical recovery.
The prior implementation worktree and other sessions' files were preserved.

## Candidate and exact diff scope

`a88a1f46` fixes R-T1 on top of `1325202e`: exactly four backend files,
60 insertions / 11 deletions. The repository adds initial/continuation date queries;
`CanonicalLabourQuery` replaces its unused unbounded facade with date paging;
`LabourProjector` rebuilds/projects one date at a time; its integration test adds the
cross-page cumulative-history and oversized-date rollback scenarios. No migration,
connector ordering/hold threshold, API, frontend or recovery implementation changed.

The accompanying release-documentation commit contains the three independent reports,
this rollout/verification decision, two raw static reports, the finalized eight-file
lineage handoff plus snapshot checksum manifest, and superseding notes/corrections in
the implementation handoff and retained-evidence assessment. Historical locked dossiers,
original inputs and production files remain unchanged. The final documentation commit
is the branch HEAD reported with this handoff; it is local, not published/CI-verified.

## Evidence reconciliation

The finalized [lineage handoff](lineage-evidence/README.md),
[control matrix](lineage-evidence/lightspeed-controls.md) and
[machine-readable controls](lineage-evidence/lightspeed-control-matrix.json) are retained
here verbatim as metadata/aggregate evidence, verified against the finalized source files
with [snapshot checksums](lineage-evidence/snapshot-sha256.json). Observation times are 17:00–17:05 Melbourne
for bounded production inspection by the separate investigation and 17:13 for offline
controls. This release review did not repeat that investigation or inspect private originals.
The copied files' original absolute paths are evidence provenance, not portable dependencies.

No replacement original export is justified. Thirteen Lightspeed originals are retained;
annual quantity 454,317 / gross 6,440,790.38 / tax 583,412.68 and the four-line 2023 day
agree with separately executed product reports. These share the Insights source/model.
All thirteen scopes are partially supported, not independently complete: monthly population,
adjustments, timezone/account/site association and closure controls remain unresolved.
Seek existing laptop controls/provenance before requesting missing targeted evidence.
Never replace originals merely because independent controls are absent.

The 369,517 missing inserts and fourteen corrections occurred in isolated rehearsals.
Observed production contained 41,743 current 2025 facts; approved original hashes were
absent from the LIGHTSPEED raw population. A separate earlier five-day/7,031-insert recovery
is not the annual recovery. Neither today's guard nor rehearsal timeout establishes the
cause of the old parsing failure. The initial waste omission also remains unexplained.

The 89 original waste pages/270 identities exist; 115 reasons must be preserved if a later
publication is authorized. No duplicate waste download is required. Recipe composition's
674 latest lineages and the checked 286-ID OpenTable page/one-day projection need no recovery.
Invoice relationship gaps require qualified matching, not replacement bulk CSVs; inspect
inventory before requesting a specific absent invoice. CTB stock membership and 18 July
page/request authority remain semantic/provenance gates, not proof of missing originals.
The sampled Tanda missing-finish/explicit-zero record correctly becomes unknown hours/cost.
Retained samples establish compatibility only, not vendor guarantees or payroll acceptance.

## Independent review and fixes

Fresh GPT-6.1 Sol reviewers independently reviewed areas they did not implement, without
recursive delegation. Their detailed reports are the source of individual dispositions:

- [All 17 complexity findings](release-complexity-review.md): RQ01–RQ17 distinguish new
  symbols, new clone participation and increments to pre-existing code, explain correctness,
  maintenance/testability implications and accept each specific debt. No suppression or
  threshold weakening. Original and fix-delta raw reports are retained as
  [original metrics](release-original-quality.txt) and [fix metrics](release-fix-quality.txt). Especially, the publication coordinator remains concentrated logic;
  external-seam transactional/adversarial tests justify accepting it for this bounded release.
  Four further raw fix-delta gates RFQ01–RFQ04 are separately assessed: two unchanged
  query-clone regroupings after removing the unused facade, and two SQL test-fixture
  shape findings. They remain visible and accepted, not reported as a green static gate.
- [Tanda ordinary/historical paths](release-tanda-review.md): R-T1 required correction.
  The startup rebuild loaded all current facts and then capped the combined history at
  50,000, allowing daily publication to accumulate data that subsequently prevented boot.
  The fix enumerates distinct dates in 256-date keyset pages and projects each date
  independently, including multi-date events. The 50,000 per-date fail-closed limit remains.
  The whole rebuild remains transactional. PostgreSQL regressions exercise 50,115 facts
  across 257 dates and rollback of an oversized single-date rebuild.
- [Lightspeed operator](release-operator-review.md): no required defect; explicit single
  mode, no automatic missing→correction transition, durable receipts/intents and unknown
  outcome reconciliation, server/client v2 contract and failure messages reviewed.

## Component recommendations

| Component | Recommendation | Reason / release boundary |
|---|---|---|
| Lightspeed operator and safety runbooks | Ready for separately authorized software publication after final checks | Compatible with deployed v2 server; no schema dependency. Does not authorize invocation or historical recovery. Keep approvals and file/mode-specific reconciliation records. |
| Evidence, reporting acceptance procedure, invoice repair design | Ready as documentation | Corrected retained-evidence assumptions; invoice mutation remains unimplemented. Browser acceptance remains an owner-session task. |
| Labour rebuild fix | Ready after independent fix review and backend checks | Removes lifetime cap, retains per-date bound and rollback. Safe independently of historical capture; include matching query/repository/projector/test changes together. |
| V128 and guarded Tanda binary | Conditional, not a default rollout recommendation | Can ship only with explicit operational acceptance of paused refresh, migration/resource rehearsal and guarded configuration below. No vendor ordering guarantee is manufactured. |
| Ordinary Tanda publication on current legacy population | HOLD | V128 leaves revision/team evidence null; matching legacy identities or labels hold. New captures cannot safely bootstrap them. Existing figures age rather than becoming current. |
| Tanda history, legacy bootstrap, absence retirement, payroll acceptance | HOLD | Vendor revision/snapshot/deletion semantics and independent population/component controls unresolved; no bootstrap/compensation command supplied. |
| Every historical recovery, Lightspeed corrections, waste/invoice/stock/detail repair | HOLD, outside this release | Exact evidence, scope, baselines, safeguards and explicit approvals still required. |

The integrated branch is not permission to deploy every component. An independent operator
release can omit the Tanda backend commit and V128. Do not cherry-pick fragments of the
capture guard or deploy default-enabled Tanda and assume routine refresh will continue.

## Tanda publication hold decision table

Every hold stops the entire capture before any canonical membership/projection commit;
raw capture/receipts can remain durable. There is no partial successful publication.

| Condition | Outcome / diagnosis |
|---|---|
| Publication disabled; capture already HELD | Retain raw, reject publication; a HELD capture requires a new capture, not a disguised retry. |
| Missing/mismatched/unplanned page, invalid JSON/shape/hash/request/run, missing terminal page or exhausted proof budget | Proof failure; no accepted membership. A failed/partial/missing source run cannot prove publication. |
| Empty membership or an existing fact absent within its applicable worked/roster window | No withdrawal authority; entire capture held, not a deletion or successful empty refresh. |
| Any newer generation already PUBLISHED, even a disjoint date window | Older capture held globally. Concurrent publications serialize under one installation advisory transaction lock. |
| Previously published installation scope differs | Scope-change hold. Singleton observed location is not independently verified account provenance. |
| Missing required source/team revision or native team ID; invalid final publication inputs (combined measure, duplicate ref, out-of-window date, raw ID outside proof) | Invalid/unordered input hold. Before validation, the mapper deduplicates repeated envelopes (identical/equal or newest ordered observation) and filters out-of-window observations. Equal-revision conflicting duplicates still hold. No fetch-time or file-order substitute. |
| Matching current fact has null legacy ordering/team evidence | Legacy hold. A newer wall-clock capture does not qualify legacy revision order. |
| Lower source revision; equal revision with changed observation | Stale/conflicting hold. Equal identical observations may be no-ops, subject to all other checks. |
| Same native team with stale team revision or equal revision/changed label | Team-label hold. Source fact revision cannot order a team rename. |
| Captured labels map to different native IDs, conflicting metadata for one native ID, cross-date label reuse/unknown legacy identity, stale/equal-conflicting global team metadata, >1,000 evidence tuples | Identity hold, including new shift IDs in otherwise disjoint windows. No guessed department allocation. |
| >50,000 inputs/current affected-window facts, per-date projection overflow, SQL/lock/projection failure | Bound or transaction failure; rollback canonical successors, exact members and projections together. Receipt records hold/failure separately. |

Moved shifts are looked up by identity as well as date; both old and new dates are projected
inside the transaction. A retry of an already PUBLISHED capture is idempotent. These rules
are protective assumptions about observed revisions, not proof that vendor revisions change
for every modeled field or that paginated results are coherent complete snapshots. Existing
connector failure detail distinguishes holds from SUCCESS; processing-stage fields are absent.

## Concrete rollout plan — not executed

1. Obtain separate push/PR/merge and deployment authorization for named commits/components.
   Pin immutable application artifacts and review the actual migration set against deployed
   Flyway history. Final lineage observed production at PR293/V127, not this candidate.
   No migration was modified by this release fix; V128 is additive, unapplied locally
   relative to production, and includes three nullable metadata columns, three receipt
   tables, FKs and indexes. It does not fabricate/backfill legacy revisions.
2. For an operator-only release, publish the reviewed frontend with the existing v2 server.
   Check served asset version and API response shape with authorized read-only previews.
   Do not start an apply. Preserve downloaded journal/receipts; do not clear unknown intents.
3. Before any Tanda rollout, rehearse V127→V128 on an approved disposable snapshot or
   representative synthetic legacy database. Confirm migration success, unchanged existing
   canonical fields/counts, null legacy metadata, empty receipt membership and successful
   startup projection rebuild. Measure index/DDL lock duration, table size, disk/WAL headroom,
   heap and startup time. Set bounded maintenance/abort criteria before production execution.
   Local synthetic PostgreSQL tests are not production timing evidence.
4. In the approved maintenance window, stop scheduled Tanda capture and prevent manual Run
   now; drain in-flight work and ensure a single application instance. Do not overlap an old
   ungated publisher with a new one. `TANDA_SYNC_ENABLED=false` only disables scheduling;
   it is not a manual-trigger barrier. Deploy with `TANDA_PUBLICATION_ENABLED=false` and
   keep manual capture unavailable operationally unless raw-only capture is explicitly
   accepted. Disabling publication still permits raw retention if capture is invoked.
5. Apply V128 through normal Flyway startup, never hand-edit migration history. Check health,
   migration version and successful startup completion; verify old figures remain available
   with their original qualifications. Stop rollout on migration/rebuild failure, unexpected
   publication, changed legacy facts or resource exhaustion. Maintain the guarded binary.
6. Before enabling even qualified ordinary capture, demonstrate the actual connector→runner→
   status path on disposable legacy state: raw pages retained, HELD capture, no new members,
   unchanged canonical/projection, PARTIAL run with useful failure type/message. Also verify
   failed-before-persist yields FAILED. Existing tests cover constituent seams; the full path
   and authenticated operational read remain unexecuted acceptance checks. Never expect
   missing Tanda processing-stage metadata to prove canonicalization.
7. Re-enabling publication needs a separate decision: legacy bootstrap and vendor semantics
   remain unresolved. No rollout step enables history, retries an unknown Lightspeed outcome,
   changes grants, applies financial corrections or runs compensation.

## Health, functional checks and rollback

Use authorized `GET /actuator/health` and `GET /api/connectors` reads; inspect startup/migration failures and
Tanda failure details. A hold must be visible as PARTIAL/FAILED, not a successful refresh.
Inspect receipt qualification for deeper diagnosis, but there is no dedicated capture-status
API. On a held capture verify zero members for that capture and unchanged prior canonical
versions and affected resolved days. On any future approved publication verify exact member
identity/raw provenance, old/new-date projections, null propagation and source qualifications;
SUCCESS means accepted present observations, not complete payroll or source coverage.
Use synthetic allowed captures for functional rehearsal, not fresh vendor retrieval.

Resource limits: publication reconstruction 32 MiB/50,000 decoded rows, individual response
16 MiB, at most 10,000 retained pages, 1,000 team evidence tuples, 50,000 facts per projected
date, publication transaction 60 seconds, receipt operation 30 seconds and lock wait 5 seconds.
The aggregate capture budget is checked after raw retention; it is not a network/disk quota.
Date paging avoids lifetime fact loading but the full rebuild remains one transaction and
revisits overrides per day. Paging limits each query response; it does not prove a
constant-memory whole rebuild because Hibernate may retain managed entities until transaction
completion. Large history can still increase boot time, SQL work and WAL;
measure before rollout. Multi-instance startup recovery/publication interleaving is unproved;
the single-instance drain requirement is deliberate.

Operator rollback: serve the prior UI only after stopping operator use; retain all journal,
receipt and reconciliation evidence. Do not use an older client to retry an unknown outcome.
Guard rollback: disable publication/capture and keep the guarded compatible binary. Additive
schema compatibility does not make a downgrade to an ungated publisher safe. Never drop
receipt tables, rewrite raw bytes, edit applied migrations or restore old projection semantics
that lose independent roster/worked unknowns. A failed transactional rebuild preserves its
prior projection. After any approved future publication, reversal needs reviewed receipt-scoped
bitemporal compensation; no implemented/rehearsed Tanda compensation command is claimed.
Backup restoration, if ever necessary, is a separately approved incident operation.

## Verification and remaining limits

Final local verification on code commit `a88a1f46`:

- Java 25 / committed Gradle 9.5.0, offline, two workers, synthetic configuration disabling
  scheduled/source runners; `./gradlew test spotlessCheck` passed in **8m22s**.
  **455 suites, 2,286 tests: 2,278 passed, eight skipped, zero failures/errors.**
  Log: `/tmp/goldys-release-backend-full.log`; XML: `backend/build/test-results/test`.
- Focused PostgreSQL run: **56 passed**, including 49 architecture checks, five projector
  tests and two query tests. Initial null-query-parameter failure was fixed and the focused
  run then passed; the full run verifies the final code including unused-facade removal.
- Eight gated skips: live LLM evaluation; invoice PDF LLM evaluation; two live CTB recipe
  access tests; retained Lightspeed parser coverage; full Lightspeed recovery rehearsal;
  retained CTB capture rehearsal; retained CTB waste rehearsal. No live/private input
  configuration was enabled to turn those green.
- Operator reviewer: **45 mocked tests passed**, plus full-manifest client-budget and
  nonprefix partial-progress probes. No backend recovery invocation.
- Documentation checker: **861 local links, 19 source hashes, 217 requirement dispositions,
  18 skills and 32 installed hashes** passed before final result annotations; final rerun
  is recorded in the completion message. Eight copied lineage artifacts match checksums.
  `git diff --check` passed. No new explicit Markdown anchors require separate resolution.
- Ripwire fix delta exits **2**, with four individually accepted raw findings RFQ01–RFQ04;
  the original 17 are independently assessed as RQ01–RQ17. No clean-gate claim, suppression,
  acknowledgment or threshold change. The focused edit check finds no signature change;
  its ambiguous static call graph is not treated as a complete caller proof.
- Independent Tanda re-review approves the final query split, unused-facade removal and
  meaningful tests by inspection; coordinator runtime results above close its test gate.
  Independent operator and complexity reviews found no remaining required code finding.

Heavy suites were serialized. No repeated expensive run followed a successful final check.
Prior candidate verification remains in [implementation handoff](implementation-handoff.md).
No frontend implementation changed in this review, so its prior typecheck/lint/931 tests/build
and applicable weekly browser results are retained, not rerun. Operator reviewer reran 45
mocked tests and two in-memory resource/partial-progress probes; no real browser or backend
recovery execution occurred. No reporting completeness, production acceptance or payroll
acceptance is claimed. Missing external controls block data operations, not the independent
operator software improvement.

## Main integration — 2 December 2026

The local branches are reconciled on main `b933d7b9` without changing the
reviewed Tanda production implementation. Both sibling acceptance-test commits
(`ef107edd` and `517308b3`) are included. The labour date-paging correction,
weekly-report browser fixture correction, next-phase plans/control dossier,
invoice repair design, lineage handoff and Lightspeed fresh-evidence commits
(`5e3d38e8`, `422c83b4`) are included. The operator changes already in PR #294
are not reapplied, and all PR #295 ingestion fixes are retained. The lone recent
uncommitted README deletion is already represented by `8cfa3190`; its original
worktree is preserved. No original export, private checkpoint, credential or
production configuration is added.

The two live runbook hash updates required by PR #294 are reviewed in the
[control builder record](../../../ops/audits/next-phase-controls-20261202/README.md).
Exact comparison confirmed that no other dossier content changed. The historical
inventory lock and evidence remain untouched.

Software integration does not close operational holds. V128 leaves existing
revision/team evidence unknown; ordinary legacy refresh can therefore be held.
Drain/disable ingestion and rehearse populated migration/resource behavior before
any separately authorized rollout. Do not run historical recovery, bootstrap,
compensation or source retrieval from this merge. Earlier local-only and pending
statements in the retained reports describe their original review checkpoints.

### Combined static review

[Raw quality report](main-integration-quality.json) compares `b933d7b9` with
`91f82bb2`, the combined code/test tree before documentation-only integration
corrections. It reports 109 rows, including 31 gating findings and 69 new-symbol
findings. This is not a clean quality gate; no suppression, baseline or threshold
was changed. The complete Tanda implementation matches the independently reviewed
held candidate. Existing detailed dispositions remain in the
[release complexity review](release-complexity-review.md),
[ingestion-path review](tanda-ingestion-acceptance.md) and
[local acceptance review](tanda-local-acceptance-review.md). The integration review
retains these bounded trade-offs, with the additional cross-branch matches below.

| Finding | Integration disposition |
| --- | --- |
| complexity: capture | Synthetic receipt/page fixture complexity; retain the adversarial cases (RQ01). |
| duplication: ops/audits/lifetime-coverage/test_inventory.py::InventoryTest::setUp  /  ops/audits/next-phase-controls-20261202/test_build.py::DossierTest::setUp | Temporary copied-input test setup for separate evidence tools; keep each tool independently runnable and its fail-closed lock assertions. |
| duplication: CanonicalInvoiceLineService  /  CanonicalInvoiceRelationshipPreview  /  CanonicalLabourEntryService  /  CanonicalReviewService  /  CanonicalStockCountService  /  CdpTargets  /  CtbDetailBackfillConnector  /  CtbRecipeReplay  /  CtbStocktakeRefresh  /  DeletedSaleReportingService  /  InventoryOverrideService  /  InventoryProjector  /  InventoryReportingService  /  InvoiceController  /  InvoiceRelationshipPreview  /  JdkWebSocketCdpTransport  /  LabourOverrideService  /  LabourProjector  /  LabourReportingService  /  LightspeedIngestService  /  LightspeedPaymentIngestService  /  LightspeedSaleItemIngestService  /  LlmInvoicePdfExtractor  /  OpenTableApiClient  /  OpenTableReservationsCsvIngestService  /  PaymentReportingService  /  Product  /  ProductMappingIngest  /  ProductReportingMappingService  /  RecipeCostCanonicalizationRunner  /  RecipeDefinitionIngest  /  RecipeDefinitionProjector  /  RecipeIngredientCanonicalizationRunner  /  ReservationOverrideService  /  SaleItemReportingService  /  SalesReportingService  /  SourceProductSaleFactRepair  /  ThreadController  /  VenueSettingsService  /  WeeklyReportController  /  WorkspaceDatasets | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| duplication: EnrichedInvoiceLine  /  ForecastDay  /  LabourInput | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| duplication: RecipeFieldFact  /  sourceEvidence | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| duplication: assertHeldStatus  /  dashboardDocumentSchemaIsV2ClosedAndVersioned | Assertion/snapshot similarity across unrelated contracts; ingestion-path review explains the distinct fields and preservation guarantees. |
| duplication: assertHeldStatus  /  withdrawingTaxAssumptionWithholdsRatesButRetainsSourceCosts | Assertion/snapshot similarity across unrelated contracts; ingestion-path review explains the distinct fields and preservation guarantees. |
| duplication: captureSourceFields  /  sourceEvidence | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| duplication: current  /  currentDefinitions  /  currentEnrichedLines  /  currentInvoiceLines  /  currentInvoices  /  listFlags  /  listOpenFlags | Unchanged query-wrapper clone group reshuffled after removal of the unused labour facade; no shared domain operation to extract. |
| duplication: currentLabourForDates  /  selectedPdfs | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| duplication: facts  /  snapshot | Assertion/snapshot similarity across unrelated contracts; ingestion-path review explains the distinct fields and preservation guarantees. |
| duplication: heartbeat  /  sameFact | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| duplication: login  /  malformedJsonReturnsBadRequest | Real authenticated owner-session setup, not duplicated production authorization. Keep both transport-level and registered-connector acceptance paths. |
| duplication: login  /  missingRangeReturnsBadRequestNotServerError | Real authenticated owner-session setup, not duplicated production authorization. Keep both transport-level and registered-connector acceptance paths. |
| duplication: login  /  owner | Real authenticated owner-session setup, not duplicated production authorization. Keep both transport-level and registered-connector acceptance paths. |
| duplication: mapping  /  seedHistory | SQL fixture construction for unrelated classification and labour regression domains; retain direct domain-specific setup. |
| duplication: readJson  /  textWithinLimit | Bounded response-reader idiom shared by independently loadable browser scripts. Preserve the preview-only script without requiring the apply-capable operator. |
| duplication: sameFact  /  sameObservation | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| duplication: sameFact  /  tools | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| new-clone-of-reused-helper: current  /  currentDefinitions  /  currentEnrichedLines  /  currentInvoiceLines  /  currentInvoices  /  listFlags  /  listOpenFlags | Unchanged query-wrapper clone group reshuffled after removal of the unused labour facade; no shared domain operation to extract. |
| new-clone-of-reused-helper: currentLabourForDates  /  selectedPdfs | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| new-clone-of-reused-helper: heartbeat  /  sameFact | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| new-clone-of-reused-helper: mapping  /  seedHistory | SQL fixture construction for unrelated classification and labour regression domains; retain direct domain-specific setup. |
| new-clone-of-reused-helper: sameFact  /  sameObservation | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| new-clone-of-reused-helper: sameFact  /  tools | Typed field assignment, comparison or query idiom already reviewed in the release complexity report; cross-domain sharing would obscure the distinct contracts. |
| verbosity: CanonicalLabourEntryService | Reviewed cohesive publication/evidence boundary or regression coverage; retain with documented bounds (release complexity review). |
| verbosity: LabourProjectorIntegrationTest | Adds the 257-date rebuild and oversized-date rollback regressions; retain both boundary proofs. |
| verbosity: RawLedgerQuery | Reviewed cohesive publication/evidence boundary or regression coverage; retain with documented bounds (release complexity review). |
| verbosity: TandaLabourMapperTest | Reviewed cohesive publication/evidence boundary or regression coverage; retain with documented bounds (release complexity review). |
| verbosity: TandaStaleWindowCharacterizationIntegrationTest | Reviewed cohesive publication/evidence boundary or regression coverage; retain with documented bounds (release complexity review). |
| verbosity: files | JSON approval/evidence packet growth, not executable control flow. Preserve explicit per-file qualifications. |

### Integration verification

The combined checkout uses Java 25 / Gradle 9.5.0 and PostgreSQL 16
Testcontainers, with a clean environment and no inherited source credentials.
Frontend verification used Bun 1.4.2: typecheck, lint, 931 tests across 158 files,
and production build passed. Weekly-report Playwright verification passed six
fixture cases at 1280/800/390 widths and for permission denial, retry and missing
values. The retained real-week acceptance case remains opt-in and was skipped.
The default browser-test port was occupied; verification used isolated port 3417
without touching that process.

Offline checks passed: six next-phase dossier tests, fourteen lifetime inventory
tests, six agent-guidance helper tests, 52 preview/operator tests, dossier exact
reproduction, and documentation/requirement/skill checks (929 link targets, 19
source hashes, 217 dispositions, 18 skills, 32 installed hashes). The historical
observations and all operation-approval holds remain unchanged.

Combined backend `./gradlew --offline --no-daemon --max-workers=1 test spotlessCheck`
passed in 9m 23s: 2,332 discovered tests across 460 suites, 2,324 passed, eight
opt-in skips, zero failures/errors. This includes V128 migration/entity validation,
both Tanda acceptance suites, the date-paged rebuild/rollback regressions and all
PR #295 ingestion tests. No Java source changed after this run. The skips require
live sources, retained private input or external LLM services; they do not establish
production migration timing, vendor semantics or operational acceptance.
