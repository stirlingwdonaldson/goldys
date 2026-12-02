# W4 bounded invoice relationship repair — design only

This proposes one guarded relationship-only transaction over one explicitly selected
retained CTB CSV. It extends the [existing read-only preview](../../../ops/audits/invoice-relationships-20261202/README.md);
no matcher, write implementation, endpoint, migration, production query or apply is
added here. [PRD](../../prd.md), [SRS](../../srs.md),
[identity rules](../../connectors/matching-and-identity.md#invoice-metadata-canonical_invoice)
and [architecture invariants](../../../.claude/rules/architecture-invariants.md) bind.

## Observed baseline and bounded success

[Committed source-feasibility aggregates](source-feasibility-evidence.json) record
1,616 current headers and 8,084 lines; 1,221 headers lack supplier links/source refs
and 6,367 lines lack invoice parents. All headers trace to 47 retained CSV deliveries.
Every unparented line has one current number candidate, but that supplies neither
supplier identity nor one-to-one content authority. These are dated observations,
not approved proposal counts.

The one current pre-2000 header is unlinked and is not a current Unknown placeholder.
Historical dates alone never authorize correction. Original-document/PDF fidelity,
anomaly correction and document assignment require separate evidence and scope;
this design neither interprets PDFs nor speculates about their values.

Success for a later isolated implementation is: every explicitly approved eligible
header/line gains only the previewed structural references, all financial and
enrichment values and valid-time intervals stay exact, historical versions remain,
retry adds zero versions, and compensation safely restores those relationships
without replacing concurrent work. Populations with missing/changed/ambiguous
evidence remain held. Existing preview test results are dated evidence; the matrix
below is work still required, not a claim that mutation tests passed.

## Existing seam and proposed command

`InvoiceRelationshipPreview.preview(Selection(rawRecordId, payloadSha256))` already
guards CTB CSV source/fetcher/content, exact hash and 2 MB size; parses through
`CtInvoiceCsvParser` and `CtbInvoiceInputs`; and caps input at 100 invoices/1,000
lines. Its read-only repeatable-read transaction calls
`CanonicalInvoiceRelationshipPreview`, sharing `InvoiceHeaderSelection`,
`InvoiceCsvRevision.match` and `sameCsvContent`. It returns UNCHANGED,
RELATIONSHIP_ONLY or HELD decisions, current version IDs, proposed links and
`baselineSha256` / `relationshipSha256` with planner version `invoice-relationship-v1`.
These digests are review artifacts; there is presently no apply operation.

Keep one connector-facing retained-selection boundary and one canonical mutation
boundary. The future command takes the same explicit selection plus reviewed planner
version, full-state digest, proposal digest and exact expected successor counts.
No force, broad replay, invoice-number-only or financial-correction switch. Reuse
the preview's mapping/matching decisions, not the ordinary CSV ingestion pipeline:
ordinary ingestion can create suppliers/headers/lines, process revisions and converge
PDF gaps, which exceed this command. Extract only a narrow structural successor
operation if existing writers cannot enforce this invariant directly.

Start with one original CSV whose whole preview has zero HELD decisions; the
entire bounded request commits or rolls back. UNCHANGED decisions add no versions.
A file containing held invoices requires another explicitly reviewed bounded
selection design or another original file; silently skipping holds is excluded.
No hidden chunking or partial-commit mode is proposed. Existing input caps are local
safety limits, not source completeness promises; lower them if measured lock/runtime
budgets require it. A new HTTP/operator exposure is a separate later adapter, not
a reason to expose raw/canonical internals to business query consumers.

## Identity and full-state evidence check

Require one current, unchanged, source-qualified supplier; one unambiguous current
CTB header under existing scoped/legacy identity rules; same supplier/account and
outlet/document context; and a one-to-one exact CSV line-content/date match.
Supplier name fallback remains explicitly unverified; it cannot invent code/alias
evidence. Different suppliers with the same number, changed supplier metadata,
missing baseline, placeholder identity, repeated unmatched occurrences, PDF-origin
lines, wrong parent, financial/date/context differences and new additions hold the
whole request. Omitted baseline lines remain untouched. Balanced totals never
substitute for exact field equality.

Retain the preview's complete current-row digest using every persisted supplier,
header and line column in stable version-ID order, explicit JSON boundaries and
nulls. It includes logical/version IDs, source refs, raw IDs, amounts at stored
scale, financial/enrichment/business fields and both temporal axes. Digest candidate
sets and empty results too: a newly inserted competing header/supplier/line must
invalidate approval even when the previously selected row is unchanged. Current
preview digest covers related current candidates; the later apply receipt must
also retain selected identities' complete pre-operation histories/digests so an
intervening supersede-and-return cannot pass as unchanged. Enforce a finite history
bound and hold oversized histories instead of truncating them.

Bind planner/rule version, selected original raw UUID/hash/byte length, full current
state, selected history digest, complete ordered decisions including holds/nulls,
and expected per-entity successor counts into an operation approval digest. Recheck
original bytes, schema, caps, parsed selection, context and proposals at execution.
Any changed input, current state, enrichment, history, planner or proposal invalidates
approval; return stale/held with zero mutations, requiring fresh preview and review.

## Concurrency and transaction check

The future mutation service must call `PermissionService.require` with the existing
appropriate connector WRITE resource/action at the mutation boundary; caller identity,
session/CSRF checks and read grants never substitute for it. No manager grant is inferred.
Preview remains read-only. Configure finite transaction/statement/lock/acquisition
budgets and fail closed; the existing preview has no claimed deployed timeout guarantee.

Acquire canonical identity locks in stable order covering supplier identities,
invoice-number collision domains and scoped header/line identities, then lock and
reread all relevant current rows and history in the transaction. Row locks alone
cannot protect missing candidates or phantoms. The locking protocol must be shared
by **every** competing canonical writer that can change these candidate sets or
enrichment, including CSV, supplier and PDF-related paths. Verify the current lock
conventions before implementation; existing per-source-fact locks do not by themselves
prove a complete invoice-number/candidate-set protocol. If shared coverage cannot
be established within this slice, apply stays unavailable. A repeatable-read snapshot
and digest comparison alone are insufficient.

Recompute the complete preview/state/history under those locks, require equality
with the reviewed digests/counts, then append only structural successors. Preserve
enduring logical IDs and each entity's valid interval. Close old system-time versions
and append the new versions, with explicit original CSV and operation-receipt lineage.
Permitted business-column differences are header `source_record_ref`,
`supplier_logical_id`, `supplier_source_ref`, and matched line `source_record_ref`,
`invoice_logical_id`. New version IDs/raw provenance/recorded times and old
`superseded_at` change as normal history mechanics. Supplier facts themselves do
not change. Every other column must compare exact before/after, including null versus
zero, category/UOM, quantity, pack, tax/GST/WET/freight and PDF enrichment.

Persist immutable operation intent and exact before/after version/relationship
receipt bytes through the raw ledger in the **same transaction** as successors;
do not treat a run/stage row as proof of commit. Failure before commit leaves no
new repair evidence or canonical rows. Publish affected-date/domain events after
commit and verify resolved purchases/financial observations remain invariant;
graph joins may change as intended. Do not claim this establishes actual COGS.
An unknown response requires receipt discovery under separately authorized read-only
access before any retry. An exact receipt-backed retry checks full current/history
and returns zero changes; a second concurrent attempt serializes or holds.

## Compensation check

No whole-database restore, row deletion or reopening of old versions. A separate
reviewed compensation command binds one committed operation receipt, exact appended
versions, before/after structural states and fresh current/history digests. Under
the same locks, compensate atomically only while those exact results remain current
and histories match. Append structural successors restoring prior references and
parents, preserve all financial/enrichment/valid-time values, and retain immutable
forward/reversal lineage. Never resurrect a supplier/header that was not changed
by this operation. Intervening correction, enrichment, reparenting or a supersede-
and-return holds compensation; do not overwrite legitimate later work. Compensation
itself must have an atomic receipt and an unchanged receipt-backed retry. Finite
history/transaction limits also apply. A bounded fixture rehearsal does not establish
full-population reversal duration or a production recovery backup.

## Behavioral test matrix — future PostgreSQL 16 implementation

Reuse `InvoiceRelationshipPreviewIntegrationTest`,
`InvoiceRelationshipRehearsalIntegrationTest` and
`SupplierInvoiceIdentityIntegrationTest` fixtures and public boundaries. Source
runners stay disabled. Every non-success checks complete rows, history and raw
receipt counts; every success checks all persisted fields beyond the permitted
structural/system/provenance deltas.

| Case | Required observed result |
| --- | --- |
| Unambiguous legacy supplier/header and one-to-one lines | Exact approved successors; logical IDs, finance, enrichment and valid time preserved |
| Already scoped, reordered/format-equivalent input; repeated apply | Deterministic decisions; no extra versions on receipt-backed retry |
| Subset CSV; repeated identical lines with and without exact refs | Omitted rows retained; ambiguous occurrence holds; exact qualified refs stay deterministic |
| Same number across suppliers/outlet/document contexts; missing/changed supplier | Whole request holds; no alias/number guess, supplier creation or side effects |
| Missing header/line, Unknown identity, wrong parent or PDF-origin baseline | Whole request holds, exact reasons; no additions or PDF convergence |
| Changed quantity/amount/date/tax/UOM/pack/category; null versus zero | Holds even when totals balance; no value normalization used as repair authority |
| Source hash/size/unknown column/input limit/overlong history violation | Rejected/held before writes, bounded failure without payload leakage |
| Concurrent ordinary CSV, supplier, PDF enrichment or new ambiguous candidate | Shared locks serialize or hold; stale full-state/proposal/history rejected |
| Concurrent same request and reversed lock-order fixtures | At most one effective repair; finite lock timeout, no deadlock/duplicate successors |
| Inject failure after header successor, after one line and at receipt write | Entire request and receipt roll back; no partial graph or acknowledgement fiction |
| Permission denied at mutation boundary | No successors/receipts; direct service call cannot bypass grant |
| Lost acknowledgement after commit | Discover committed receipt, re-preview; receipt-backed retry adds zero versions |
| Projection/semantic before/after and historical as-of checks | Intended joins converge; financial/purchases controls unchanged; old relationships still queryable as-of |
| Compensation, retry and two simultaneous compensation requests | One atomic reversal; zero-change retry with exact receipt/history; no double reversal |
| Intervening financial/enrichment/relationship change or supersede-and-return | Forward stale approval/reversal held; unrelated later work/history preserved |

## Later approval gates and current limits

First commission the narrow implementation and isolated matrix, including shared
writer-lock coverage, complete histories, atomic forward/compensation receipts and
finite-budget tests. Run required backend/architecture checks then. Under separate
private-data authorization, prepare exact retained CSV IDs/hashes, current supplier/
account/context evidence, all approved decision/version IDs, counts, full-state/
history/proposal digests, preserved-field controls and explicit held population.
Agree backup/recovery checkpoint and measured compensation scope/runtime. Review
an exact write proposal only after those artifacts exist; push, deployment and
production apply each remain separately gated. Post-apply independent invariance/
projection acceptance is another observed milestone.

This task performs only local design and committed-evidence assessment. No Java
change, application test, private invoice/PDF inspection or production operation
was run. The material risk is a structural repair accidentally invoking ordinary
ingestion's wider financial/PDF behavior, or a stale/ambiguous candidate escaping
an incomplete shared lock protocol; the proposed boundary and tests must prove
both are prevented before apply can exist.
