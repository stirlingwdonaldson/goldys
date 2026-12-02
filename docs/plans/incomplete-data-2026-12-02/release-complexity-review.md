# Tanda original-delta complexity review — 2 December 2026

## Verdict and scope

**No release-blocking correctness, maintenance or testability defect confirmed in the 17
Ripwire gating findings.** Accept the specific debt described below for this release.
This is a source-and-test review, not a claim that the tests passed, the raw Ripwire
gate passed, source coverage was accepted, or deployment is authorized. The raw report
still has **17 gating findings**; none was suppressed, acknowledged, or reclassified
in the tool. This judgement is limited to these findings and does not replace the
other release-readiness reviews.

Reviewed original delta `f7e58bafc0e096bf82ff85403b4b5c772d84fc23` →
`e998ff2edbbd632e9ea4f0d2e28ff8ecb63579a2`. Review worktree was the release candidate
at `1325202e`; `git diff e998ff2e..1325202e` for every source/test carrying a gating
finding was empty. I did not implement the original change. I read the independent
review contract/persona, backend invariants, current-state Tanda section,
`codebase-design`, and `ripwire-quality-bar`. No delegation, production access,
credential access, sample export, database command or test suite was used.

The supplied original report `/tmp/goldys-next-phase-tanda-quality.txt` contains
58 reported regressions, 26 preexisting-worse rows, 32 new-symbol rows, and 17 gating
rows. IDs **RQ01–RQ17** below are stable for this review: original report order,
filtered to `gating="1"`. They are review IDs, not invented Ripwire fingerprints.
Quoted `was`/`now` numbers are the report's metric values, **not physical line counts**.
For example, the service actually grows from 111 to 309 source lines while the
reported verbosity goes from 86 to 272.

## Individual gating findings

### RQ01 — complexity: `capture`, 0 → 27, bar 15

Location: [TandaStaleWindowCharacterizationIntegrationTest.java](../../../backend/src/test/java/com/goldys/platform/connectors/tanda/TandaStaleWindowCharacterizationIntegrationTest.java), `capture`, original target line 562.

**Introduced increment:** the baseline already had a method named `capture`
(lines 189–213), returning mapped inputs from one raw row per dataset. It is replaced
by a capture-receipt builder returning a UUID, with range arguments and synthetic
request/page metadata. Thus `was=0` must not be read as “there was no capture helper.”
New branches select schedule windows, deduplicate repeated timesheet envelopes, split
100-row pages, and append a terminal empty page at an exact page boundary.

**Disposition: accept bounded test-fixture complexity; no release block.** Its
controls are explicitly synthetic and it does not replace production HTTP capture.
The loops implement the prerequisite for exercising the public publication seam,
not business assertions hidden in setup. The cost is that changes to the request
plan can require editing fixture plumbing. Fixed result assertions (223 roster + 6
worked facts and 229 memberships), missing/tampered-page tests, and separate connector
endpoint/page tests make a silent fixture-only success materially harder. Do not
extract the production verifier into this helper or reuse its expected-result logic.

**Callers/tests:** all publication scenarios in this integration class call it;
`publicationPreservesIndependentMeasuresUnknownHoursObservedZeroAndNativeEvidence`,
`emptyPartialFailedAndTamperedProofCannotPublish`, and
`unusedOldRawPagesCannotAcquireNewCaptureOrderingEvenThroughForgedManifest` inspect
actual stored/canonical outcomes. Independent production request coverage is in
`TandaConnectorTest.splitsRostersIntoBoundedWindowsAndValidatesBeforePublishing` and
`fullPagesContinueAndLaterFailurePreservesEarlierPages`; the plan's date coverage is
checked by `TandaCapturePlanTest.everySupportedRangeHasExactDailyCoverageAndBoundedDisjointScheduleWindows`.
A useful future simplification is private fixture-only page assembly if this helper
gains another transport mode; no extra shared production abstraction is warranted.

### RQ02 — duplication: 41-member constructor group, 20 tokens

Anchor: [CanonicalInvoiceLineService.java](../../../backend/src/main/java/com/goldys/platform/canonical/CanonicalInvoiceLineService.java), original target line 35.

**Introduced increment:** only `CanonicalLabourEntryService` changes in this group.
Its constructor grows from two dependency assignments to three (`repository`,
`publisher`, `jdbc`), joining the existing normalized three-assignment pattern.
The other 40 members pre-exist unchanged; the *expanded finding* is introduced.
I inspected the actual constructor bodies for every listed member, including the
three-argument `CanonicalReviewService` overload and private `Product` constructor.
They assign typed collaborators/state to their matching fields; they contain no
shared publication algorithm. The two-argument review overload instead delegates
with a clock and is not the three-assignment member.

**Disposition: retain explicit dependency injection; no release block.** A generic
initializer would lose types/locality and add an interface with no common domain
behaviour. The extra JDBC dependency is needed for the publication lock/receipt
transaction, rather than a copied constructor causing divergent validation.
**Callers/tests:** Spring constructs the service; `CanonicalLabourIngest` delegates
to it. `CanonicalLabourIntegrationTest.unchangedRetryDoesNotAppendAVersion` and
`changedFactSupersedesThePriorVersion`, plus the publication integration class,
exercise the constructed service. No change to the other 40 constructors is justified.

### RQ03 — duplication: `EnrichedInvoiceLine | ForecastDay | LabourInput`, 37 tokens

Anchor: [EnrichedInvoiceLine.java](../../../backend/src/main/java/com/goldys/platform/canonical/EnrichedInvoiceLine.java), original target line 69.

**Introduced increment:** the invoice and forecast compatibility constructors are
unchanged. `LabourInput` adds the 13-argument compatibility constructor that delegates
to the extended record with three missing source-evidence fields set to null. The
older 12-argument constructor still delegates with `COMBINED`. Actual bodies are
positional `this(...)` calls, preserving distinct record contracts, not a common
transformation with copied decisions.

**Disposition: retain compatibility constructors; no release block.** Null revision
metadata is necessary for legacy observations, and Tanda guards reject that legacy
metadata rather than inventing timestamps. The maintenance risk is positional
argument drift when adding fields; a cross-domain constructor abstraction would
increase that risk. **Callers/tests:** `TandaLabourMapper` uses the full evidence-bearing
record; legacy `CanonicalLabourIntegrationTest` and
`LabourProjectorIntegrationTest.independentLegacyMeasuresPreserveMissingHours` use
compatibility forms. `legacyStateAndPublicFacadeBypassesFailClosedWithoutInventingRevision`
checks the Tanda rejection path. These are different semantic contracts, so sharing
invoice/forecast construction is not required.

### RQ04 — duplication: `RecipeFieldFact | sourceEvidence`, 26 tokens

Anchor: [RecipeFieldFact.java](../../../backend/src/main/java/com/goldys/platform/canonical/RecipeFieldFact.java), original target line 19.

**Introduced increment:** `RecipeFieldFact(RecipeField)` pre-exists unchanged and
copies `path/value/type`. New `CanonicalLabourEntry.sourceEvidence(LabourInput)`
copies `sourceUpdatedAt/nativeTeamId/teamUpdatedAt`. Both are three accessor-to-field
assignments; the data and ownership rules differ.

**Disposition: retain typed evidence capture; no release block.** There is no common
validation algorithm to consolidate. Generic property copying would conceal exactly
which immutable evidence is preserved. **Caller/test:** only
`CanonicalLabourEntryService.recordAt` invokes the new method; the publication success
test checks non-null native identity and both revisions on all 229 facts, while the
revision/rename/legacy tests exercise their downstream use. The new membership audit
is checked separately. The setter remains package-private and is called on a newly
created entity before save; this is not an in-place update to persisted evidence.

### RQ05 — duplication: `captureSourceFields | sourceEvidence`, 34 tokens

Anchor: [SourceProductSaleFact.java](../../../backend/src/main/java/com/goldys/platform/canonical/SourceProductSaleFact.java), original target line 63.

**Introduced increment:** the unchanged product-sale method assigns
`quantitySold/amount/productName/siteNumber`; the newly added labour method assigns
the three source-evidence fields identified in RQ04. I inspected both bodies, not
just their names. They contain no branch, I/O, or shared normalizer.

**Disposition: retain explicit field lists; no release block.** Their common shape
is entity construction, and sharing a property copier across unrelated fact types
would reduce auditability. **Caller/test:** product capture is invoked by
`SourceProductSaleFactService`; new labour capture is invoked by `recordAt`.
`publicationPreservesIndependentMeasuresUnknownHoursObservedZeroAndNativeEvidence`,
`sourceRevisionOrdersCorrectionsAndEqualConflictsHoldWholeWindow` and the team-revision
tests exercise the introduced labour data. No regression to the unchanged product
capture body was found or tested in this review.

### RQ06 — duplication: `currentLabourForDates | selectedPdfs`, 106 tokens

Anchor: [CanonicalLabourQuery.java](../../../backend/src/main/java/com/goldys/platform/canonical/CanonicalLabourQuery.java), original target line 26.

**Introduced increment:** baseline `currentLabourForDates` loaded all current history
then filtered it. It now returns empty for empty dates, makes a database date query
with a 50,001-row probe, rejects over 50,000, and maps to views. Unchanged
`CtbInvoicePdfReenrichRunner.selectedPdfs` parses configured UUIDs, deduplicates them,
rejects more than 100, validates each raw PDF, and returns payloads; its empty
configuration has different semantics (select all retained PDFs). Actual bodies
share a bounded-selection/stream outline, not an interchangeable query contract.

**Disposition: retain the date-bounded query; no release block.** The new code fixes
an unbounded history load and fails rather than truncates. Reusing CTB selection
would couple canonical reporting to a connector and conflate empty semantics and
limits. **Caller/tests:** `LabourProjector.projectDates` calls this facade.
`CanonicalLabourQueryTest.dateProjectionNeverLoadsUnrelatedHistory` forbids the old
unbounded read and verifies the 50,001 probe; `oversizedDateProjectionFailsInsteadOfTruncating`
checks overflow. `movedObservationReprojectsOldAndNewDatesEvenAcrossCaptureBoundary`
checks the real projection result for old and new dates.

### RQ07 — duplication: `heartbeat | sameFact`, 22 tokens

Anchor: [WorkspaceWorkerController.java](../../../backend/src/main/java/com/goldys/platform/workspace/WorkspaceWorkerController.java), original target line 129.

**Introduced increment:** workspace heartbeat is unchanged: authenticate the token,
then call `jobs.heartbeat(id, lease.fence())`. Labour `sameFact` changes from a long
field comparison to `sameObservation(input) && Objects.equals(department,
input.department())`. The normalized short call/combine shape newly joins the group;
there is no copied authentication, lease, or labour decision.

**Disposition: retain the domain-specific bodies; no release block.** Consolidation
would incorrectly connect authentication and fact identity. **Callers/tests:** the
heartbeat HTTP endpoint is covered for rejection before service access by
`WorkspaceWorkerControllerTest.everyWorkerOperationRejectsMissingOrWrongTokenBeforeServiceAccess`.
The new `sameFact` is called by labour `recordAt`; retries/corrections are covered by
`CanonicalLabourIntegrationTest` and the publication revision/idempotence tests.
No workspace code changed or workspace runtime test was run for this assessment.

### RQ08 — duplication: `sameFact | sameObservation`, 174 tokens

Anchor: [CanonicalInvoice.java](../../../backend/src/main/java/com/goldys/platform/canonical/CanonicalInvoice.java), original target line 159.

**Introduced increment:** invoice `sameFact` is unchanged. Labour moves most of its
existing `sameFact` comparisons into new `sameObservation`, adds native team ID, and
intentionally leaves department-label comparison in `sameFact`. The pair is a real
normalized equality-chain resemblance (the bounded current clone inspection reports
similarity 0.84), not evidence that the labour semantics pre-existed in full.
Invoice equality covers invoice/supplier/date/tax/amount fields; labour covers native
team, measure, staff, date, independent hours/costs and shift boundaries.

**Disposition: retain explicit domain equality; no release block.** Both use local
null-aware, scale-insensitive decimal comparison. Sharing full equality across these
types would hide which fields define a source correction. In labour, equal source
revision may coexist with a newer team label revision, so splitting observation from
label equality is consequential and appropriate. **Callers/tests:** `recordAt` uses
`sameFact` for persistence idempotence; `validateTanda` uses `sameObservation` for equal
source-revision conflicts and separately checks team revision/label changes.
`sourceRevisionOrdersCorrectionsAndEqualConflictsHoldWholeWindow` checks same-revision
cost changes and successful newer corrections, including retry without another
version; `teamRenameNeedsTeamRevisionAndNativeLabelCollisionHolds` checks a rename
without, then with, its own newer revision. The decimal helper existed in labour
before this delta. A later addition of more observation fields must extend this
explicit comparison and its regression cases.

### RQ09 — duplication: `sameFact | tools`, 22 tokens

Anchor: [CanonicalLabourEntry.java](../../../backend/src/main/java/com/goldys/platform/canonical/CanonicalLabourEntry.java), original target line 151.

**Introduced increment:** the newly shortened labour `sameFact` joins unchanged
`WorkspaceWorkerController.tools`: authenticate token, then return
`reporting.tools(id, lease.fence())`. I inspected both; the workspace method carries
an HTTP/lease contract and has no equality logic.

**Disposition: retain the small labour predicate; no release block.** Its
`sameObservation + department` composition keeps two revision axes understandable.
A shared “call two things” helper would add indirection without reusable behaviour.
**Callers/tests:** `recordAt` and the retry/correction/rename tests cited in RQ08
exercise labour. The worker token test cited in RQ07 calls the tools endpoint as
well. No workspace behaviour is introduced here.

### RQ10 — new-clone-of-reused-helper: `currentLabourForDates | selectedPdfs`, 0 → 3

Same anchor and bodies as RQ06; this is a **separate gating row**.
**Introduced increment:** the labour bounded-query rewrite joins a normalized family
whose reported reuse count is 3; it does not create three new CTB PDF implementations.
**Disposition: no release block for this row.** A callable common helper does not
exist: the canonical date query and CTB configuration selection have different
inputs, outputs, empty semantics and bound policies. Consolidating them would leak
connector concerns across the canonical seam. **Callers/tests:** `LabourProjector.projectDates`,
`dateProjectionNeverLoadsUnrelatedHistory`,
`oversizedDateProjectionFailsInsteadOfTruncating` and the moved-date integration test
provide the specific safety argument, as detailed in RQ06. Accept the repeated outline,
not an unreviewed generic clone exemption.

### RQ11 — new-clone-of-reused-helper: `heartbeat | sameFact`, 0 → 23

Same anchor and inspected bodies as RQ07; separate gating row.
**Introduced increment:** the labour equality wrapper newly resembles a short
normalized call pattern with a reported reuse count of 23. No 23 new heartbeat
implementations were added. **Disposition: no release block.** There is no reusable
heartbeat/authentication helper that implements labour equality; applying one would
mix trust-boundary handling with immutable fact comparison. The introduced predicate
is directly exercised through `recordAt` by labour retry/correction and publication
revision tests; unchanged heartbeat token rejection is covered by the worker test.
Keep the two small typed interfaces.

### RQ12 — new-clone-of-reused-helper: `sameFact | sameObservation`, 0 → 23

Same anchor and inspected comparison bodies as RQ08; separate gating row.
**Introduced increment:** the new labour `sameObservation` joins the established
entity equality-chain family. It mostly relocates labour's existing comparisons,
but adds native-team comparison and changes the role of department metadata. The
reported reuse count 23 is not a count of 23 introduced labour copies.
**Disposition: no release block.** The reusable decimal primitive is already local
and unchanged; the rest is a deliberate per-domain field list. A generic reflection
or cross-entity equality helper would make it easier to omit the distinction between
source and team revisions. **Callers/tests:** `validateTanda` and `recordAt` are the
two relevant uses; correction/equal-conflict and team-rename tests cited in RQ08
check both meanings. Accept the comparison-chain debt, with the explicit field-list
maintenance obligation, rather than weakening the guard.

### RQ13 — new-clone-of-reused-helper: `sameFact | tools`, 0 → 23

Same anchor and inspected predicate/controller bodies as RQ09; separate gating row.
**Introduced increment:** labour's new two-part predicate joins a reused normalized
short-call family. The tools endpoint pre-exists unchanged.
**Disposition: no release block.** Tool discovery's token/lease enforcement cannot
supply source observation equality. The useful seam is the package-private labour
predicate, tested via canonical persistence, not a cross-domain callback utility.
**Callers/tests:** labour `recordAt`, `unchangedRetryDoesNotAppendAVersion`,
`sourceRevisionOrdersCorrectionsAndEqualConflictsHoldWholeWindow`, and the rename test;
worker `everyWorkerOperationRejectsMissingOrWrongTokenBeforeServiceAccess` also covers
the unchanged tools endpoint. No copied decision or missing shared fix was found.

### RQ14 — verbosity: `CanonicalLabourEntryService`, 86 → 272 (+186), bar 60

Location: [CanonicalLabourEntryService.java](../../../backend/src/main/java/com/goldys/platform/canonical/CanonicalLabourEntryService.java), original target line 18.

**Introduced increment:** the service was already over the line threshold, but almost
all publication orchestration/validation is new: JDBC dependency, Tanda bypass guard,
source-evidence persistence, bounded current scope, installation-wide advisory lock,
revision and absent-membership validation, cross-date team identity validation,
membership persistence, old/new-date events, and publication status in one transaction.
The new `validateTanda` (complexity 35, 93 reported lines) and `publishTanda` (78 reported
lines) are consequential even though their new-symbol rows do not themselves gate.

**Disposition: accept concentrated, tested publication logic; no release block.**
This is the highest maintenance cost of the 17 rows, not harmless boilerplate.
Inspection found three ordered validation groups (capture scope/proof, per-fact
ordering, cross-date team identity), early failure returns before mutation, bounded
queries, and one transaction that joins facts/membership/projections. Keeping those
checks behind the canonical ingest seam gives callers a deep operation. Extracting
DB-dependent validation into a public policy interface now would distribute the same
transaction/ordering knowledge without demonstrated reuse. The string-key JDBC
receipt map and repeated HELD updates increase change risk; a typed internal receipt
and named private validation groups would become worthwhile if another source or
rule axis is added. They are optional future changes, not a threshold-driven split.

**Callers/tests:** `TandaPublicationService.verifyAndPublish` is the production caller
through `CanonicalLabourIngest.publishTanda`; generic `record`/`synchronize` reject
Tanda. Source ordering, absent membership, missing revision, correction/idempotence,
legacy bypass, native label collisions across disjoint dates, unseen-shift stale team
metadata, concurrency, and moved dates each have named scenarios in the publication
integration class. Especially consequential are
`concurrentOverlappingWindowsSerializeAndRetryDoesNotDuplicate`,
`projectionFailureRollsBackFactsMembershipAndPublicationButKeepsPages`,
`disjointWindowCannotReuseKnownOrUnknownNativeTeamsHistoricalLabel` (both known/legacy
identity cases), and `unseenShiftCannotReintroduceOlderTeamMetadataAcrossDisjointDates`.
These test the external seam rather than private method shape. No opaque untestable
branch justifying a release-blocking refactor was confirmed. Tests still need actual
execution by the implementing/release session; static review cannot prove PostgreSQL
locking, transaction rollback or event ordering at runtime.

### RQ15 — verbosity: `RawLedgerQuery`, 112 → 144 (+32), bar 60

Location: [RawLedgerQuery.java](../../../backend/src/main/java/com/goldys/platform/ingestion/RawLedgerQuery.java), original target line 11.

**Introduced increment:** existing replay methods are unchanged; `tandaPage(UUID)`
and its typed result add source/API/content-type/fetcher/16 MB bounds, byte length/hash
verification and capture metadata. The guard resembles existing Lightspeed evidence
validation but has source-specific limits and metadata. It is one additional bounded
ledger facade operation, not growth in a global decision hub.

**Disposition: accept the evidence facade extension; no release block.** Keeping raw
entity access/hash checks inside ingestion preserves the connector boundary. Moving
the validation into Tanda to shorten this facade would expose raw persistence or
duplicate integrity logic. **Callers/tests:** only
`TandaPublicationService.retain` and `verifyAndPublish` call `tandaPage`.
`emptyPartialFailedAndTamperedProofCannotPublish` checks a manifest digest mismatch;
`unusedOldRawPagesCannotAcquireNewCaptureOrderingEvenThroughForgedManifest` checks
retained metadata/fetched-time authority through this facade. These are not direct
coverage of every rejection arm in `tandaPage`; no isolated wrong-source/oversize/hash
unit test was found in the inspected Tanda tests. The arms are a short positive
allowlist and deterministic checks, not an untestable algorithm. Additional direct
negative cases would be useful if the ledger contract is broadened; this limited
coverage gap alone does not make this source-preserving addition unsafe for release.

### RQ16 — verbosity: `TandaLabourMapperTest`, 69 → 113 (+44), bar 60

Location: [TandaLabourMapperTest.java](../../../backend/src/test/java/com/goldys/platform/connectors/tanda/TandaLabourMapperTest.java), original target line 13.

**Introduced increment:** one 45-source-line test,
`missingCostStaysUnknownAndObservedZeroDurationStaysZero`, is added to the prior two
mapper tests. It mutates one roster row first to missing cost, then zero duration,
no breaks and observed zero cost, remaps and selects that source ID each time.

**Disposition: keep the explicit missing/zero regression; no release block.** The
extra lines distinguish unknown cost with positive hours from measured zero values;
the assertions inspect returned facts, not implementation branches. Repeated mapping
arguments and record selection are local, readable fixture use. **Tested seam/caller:**
`TandaLabourMapper.map`, used by publication and connector validation. Existing
`mapsRealShapesDeduplicatesEnvelopesAndKeepsOpenShiftsUnknown` checks missing worked
hours and independent roster fields; `rejectsUnknownTeamsRatherThanGuessingTheirReportingGroup`
checks identity failure. Splitting this small class solely to lower a metric would
make these related mapping guarantees harder to find.

### RQ17 — verbosity: `TandaStaleWindowCharacterizationIntegrationTest`, 169 → 542 (+373), bar 60

Location: [TandaStaleWindowCharacterizationIntegrationTest.java](../../../backend/src/test/java/com/goldys/platform/connectors/tanda/TandaStaleWindowCharacterizationIntegrationTest.java), original target line 55.

**Introduced increment:** the old three stale-window characterization tests and raw
mapping helper are substantially replaced by 15 scenario methods (one parameterized
for two identity modes), receipt helpers and captured-page construction. This is
new coverage and fixture complexity, not simply a pre-existing long test class.
RQ01 accounts for the largest control-flow hotspot inside the fixture helper.

**Disposition: accept cohesive integration coverage; no release block.** The class
shares one Spring/PostgreSQL setup and one public publication seam. Each scenario
has its own database reset and names a particular rejection/atomicity guarantee;
assertions check persisted membership, superseded/current facts, projection results
and retained pages. Production decisions are not reimplemented as expected-value
functions. Hard-coded fixture counts are intentional regression baselines; their
maintenance cost is limited to changing the fixture/population. The synthetic
transport proof is documented and separately checked by connector/plan tests.

**Tests/callers:** the 15 scenarios are success with independent measures; older capture;
stale/new absence; equal/newer revisions; missing revisions/duplicate conflict;
empty/partial/failed/tampered proof; moved dates; rename/collision; disjoint known/legacy
label reuse; unseen-shift stale metadata; legacy/public bypass; concurrent overlap;
old-raw forged proof; switch hold; and projection rollback. A future split is justified if a second publication mode gives
these tests incompatible setup, not by class length alone. Do not extract or delete
failure assertions to reduce the metric.

## Verification and limits

Read actual baseline/target diffs and all affected source/test bodies. Inspected all
members' constructor bodies in RQ02 and both sides of every other clone group.
A bounded `ripwire backend --clones --limit=10000 --legend=compact` inspection supplied
the concrete equality/selection pair matches; it does not replace the original
ref-pair report and its small normalized groups. No thresholds/ack files changed.
No heavy suite, DB, production, source fetch/export or network call was made. This
file is the only owned artifact.

Runtime checks remain with the release/implementing session: focused Tanda mapper,
connector, plan, canonical date-query and PostgreSQL publication tests; required
backend `test spotlessCheck`; and separate release evidence/source-lineage checks.
No claim about CI or deployment follows from this review. The material residual
risk is the concentrated transaction/revision logic in RQ14, whose runtime locking
and rollback guarantees must be demonstrated by the existing meaningful integration
cases. The 17 raw gating rows remain visible as accepted, specifically explained
trade-offs, rather than a claimed clean oracle result.

## Release-fix increment R-T1 — independent follow-up

This section assesses the subsequent **working-tree delta against `1325202e`**, not
additional findings in the original `f7e58baf..e998ff2e` 17-row report. I inspected the
four backend-file changes (repository, query facade, projector and integration test)
and both bodies of the newly reported clone pair. No tests were executed for this
follow-up; the following references describe tests read, not observed test results.

**Code verdict: no Required issue confirmed in the startup fix.** Startup seeding
calls `LabourProjector.recomputeAll`; it now discovers distinct current dates using
ordered 256-date keyset pages (`labourDate > :after`), projects one date at a time,
and advances from the last date. Thus a venue lifetime total over 50,000 no longer
incorrectly trips the per-date fact limit. The single-date query retains its 50,001
probe and exception rather than truncating. Both discovery queries filter superseded
facts, return distinct dates, and order by the same key used for advancement. Empty
history terminates immediately; a 257th date requires another page. Date-triggered
`recompute` likewise applies the bound separately per date. Whole rebuild deletion,
all day projections and the oversized-day exception remain under the public
`@Transactional` method, preserving rollback of a partially rebuilt projection.
`StartupProjectionSeeder`, `LabourProjectionListener` and `LabourOverrideService`
remain the production callers across the same seam.

`rebuildPagesDatesAndAllowsMoreThanFiftyThousandFactsAcrossHistory` seeds 50,115
facts across 257 dates and asserts 257 resolved dates plus both boundary-day totals
(195). `oversizedSingleDateRollsBackEntireRebuild` seeds a prior resolved row and
50,001 facts on one day, then checks the exception and survival of that prior row.
These are meaningful PostgreSQL regression cases for the reported startup failure
and rollback invariant. Runtime results belong to the implementing session.

The initially supplied `/tmp/goldys-release-quality.txt` records three working-tree
gates, including newly unreachable `currentLabour`. That unused facade has now been
deleted; source search finds no remaining `currentLabour(` use. This removes an
unneeded unbounded API after its sole caller was replaced, rather than disguising
unreachable code. The repository's existing `findAllCurrent` remains outside this
small change; the new projector does not call it.

### RFQ01 — duplication: `mapping | seedHistory`, 23 tokens

Anchor: [ProductReportingIntegrationTest.java](../../../backend/src/test/java/com/goldys/platform/classification/ProductReportingIntegrationTest.java), `mapping`, line 726.

**Introduced increment:** unchanged `mapping` performs one parameterized JDBC insert
into `product_reporting_mapping` with six typed arguments. New `seedHistory` performs
one parameterized JDBC insert/select into `canonical_labour_entry`, using
`generate_series`, generated UUIDs, a retained synthetic raw ID, a modulo date and
fact/day counts. I inspected both SQL bodies and arguments. They share a normalized
single-`jdbc.update` structure; neither implements the other's test data contract.

**Disposition: accept; no release block.** Combining these unrelated fixture writes
would hide their table/field contracts behind a generic SQL helper without removing
business logic. `seedHistory` is used only by the two new startup/boundary regression
tests above. Existing product mapping scenarios call `mapping`; its body is unchanged.
The generated fact count and date spread are exactly what lets the new tests cross
the two relevant boundaries without constructing 50,000 Java objects.

### RFQ02 — new-clone-of-reused-helper: `mapping | seedHistory`, 0 → 5

Same inspected bodies and anchor as RFQ01; this is a distinct raw gating row.
**Introduced increment:** `seedHistory` joins a normalized JDBC-fixture pattern with
reported reuse count 5; five new copies of product mapping were not added.
**Disposition: accept; no release block.** There is no common callable mapping helper
that can seed canonical labour history. Typed SQL and local parameters keep each
fixture's schema assumptions visible. The two new integration scenarios are the
specific consumers/verification obligation. No suppression, threshold adjustment,
extra abstraction or metric-driven refactor is warranted for either RFQ row.

### RFQ03 — duplication: current/read-facade family, 25 tokens

Members: `current | currentDefinitions | currentEnrichedLines | currentInvoiceLines |
currentInvoices | listFlags | listOpenFlags`. Anchor:
[RecipeSectionIngest.java](../../../backend/src/main/java/com/goldys/platform/canonical/RecipeSectionIngest.java), `current`, line 47.

**Introduced increment:** no remaining member's body changes in the four-file fix.
I inspected all seven bodies: recipe sections/definitions, invoice metadata and
invoice-line/enriched-line methods retrieve their own repository's current rows and
map to typed values; the two flag methods retrieve either all or unresolved flags,
ordered by occurrence, and map to flag views. The removed labour facade formerly had
the same repository-read/stream/map/toList structure. The initial three-gate snapshot
before deletion does not contain this pair of rows; the final four-gate snapshot
does. Together with empty diffs on all five files housing these seven methods, this
shows a regrouped report identity after deleting the labour member, rather than
new duplicated read logic in any surviving method. The tool's `was=0` therefore
must not be interpreted as seven newly added implementations.

**Disposition: accept reporting regrouping; no release block.** The common operation
is typed repository-to-view mapping, with different repositories, row types, mapping
functions and current/open semantics. A generic helper would obscure those contracts
and would not fix the Tanda startup bound. The new labour startup path calls none
of these facades. Existing callers remain `RecipeDefinitionProjector`,
`InventoryProjector`, `InvoiceGraphServiceImpl`, `InvoiceLineMetricsServiceImpl`,
`InvoiceReportingService` and `InvoiceIngestFlagQueryService` as applicable. No new
test obligation follows from these unchanged bodies; existing unbounded read limits
in other domains are outside this bounded fix and were not assessed as newly safe.

### RFQ04 — new-clone-of-reused-helper: current/read-facade family, 0 → 21

Same seven inspected bodies and anchor as RFQ03; separate raw gating row.
**Introduced increment:** deletion of `currentLabour` changes the normalized family's
reported identity/reuse attribution. There are no 21 new methods or calls introduced
in this family, and the surviving definitions are byte-unchanged against the release
candidate. **Disposition: accept; no release block.** Extracting a cross-domain read
helper to change the reuse metric would increase interface complexity and conflate
open flag selection with current canonical observations. The appropriate labour
replacement is the new date-keyset seam already reviewed above. Its consumers are
startup rebuild and date projection; the two added PostgreSQL tests describe the
actual changed behaviour. No suppressions or cosmetic refactors are requested.

### Follow-up verification limits

An independent bounded static run,
`ripwire . --quality-delta --scope=backend --legend=compact`, completed with exit 2
and **four raw gating rows**, matching `/tmp/goldys-release-quality-final.txt`.
RFQ01–RFQ04 dispose those four individually; they do not erase the distinct historical
RQ01–RQ17 report. No test, DB or production operation was run by this reviewer for
the follow-up. All four fix-delta rows remain visible and specifically accepted;
PostgreSQL startup paging/limit/rollback test results must come from the implementing
session.
