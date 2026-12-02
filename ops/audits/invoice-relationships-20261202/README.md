# Invoice relationship preview — interface proposal

Status: a bounded internal preview implementation and focused tests are now written; execution is pending the serialized verification slot. There is no endpoint or apply route. The canonical seam and shared preparation described below are implemented conservatively; tests, rather than this document, must establish the observed results.

`InvoiceRelationshipPreview.preview(Selection)` validates one retained original CTB CSV via a guarded raw-by-ID lookup, exact SHA-256, 2 MB limit, known source columns and local 100-invoice/1,000-line limits. These are local safety bounds, not source population or completeness promises. It delegates inside one read-only repeatable-read snapshot to `CanonicalInvoiceRelationshipPreview` and returns UNCHANGED/RELATIONSHIP_ONLY/HELD counts with explicit version/relationship proposals.

Shared `CtbInvoiceInputs` contains the existing ingestion mapping unchanged. `InvoiceHeaderSelection` supplies the existing pure supplier-qualified legacy header decision to both ingestion and preview. Preview invokes the existing `InvoiceCsvRevision.match` and `sameCsvContent`; it never invokes canonical writers. The complete baseline digest uses every persisted column (including nulls, validity/system timestamps, raw IDs and enrichment) of relevant current header/line/supplier candidates in stable ID order. Reordered CSV input yields the same baseline/proposals; selected original CSV checksum separately binds prepared inputs.

Every decision retains `incomingSupplierRef`, including held decisions whose proposed supplier is absent. Decisions sort by invoice number, incoming supplier identity and reason, so same-number multi-supplier holds remain identifiable and deterministic. `relationshipSha256` binds planner version and the complete ordered decision records, including null proposed fields and ordered version/link identities, using JSON serialization with explicit array/string boundaries. The baseline digest also uses JSON boundaries. The selected original raw ID/checksum binds source input separately; equivalent reordered observations may share baseline/relationship digests while their original byte checksums differ. These are review artifacts, never apply tokens.

Conservative holds include missing/changed supplier baseline, missing/ambiguous header, any header field difference, missing line baseline, ambiguous repeated occurrences without an exact source-reference match, changed line content/date and PDF-origin line presence. Existing enriched values are retained without attempting PDF convergence or structural PDF reparenting. Subset inputs never retire omitted rows. No new supplier/header/line addition is proposed. A change to any baseline enrichment value invalidates its digest even when the relationship proposal would otherwise remain the same.

## Proposed boundary

`InvoiceRelationshipPreview.preview(RecordSelection(rawRecordId, payloadSha256))`

The connector owns bounded retained selection, source/fetcher/content/size/hash checks, actual `CtInvoiceCsvParser` execution and result mapping. It runs inside one read-only repeatable-read transaction. It never stores a replay plan, invokes ingestion, fetches a source or mutates canonical state. Start with one explicitly selected retained CSV; use an explicit maximum byte/invoice/line limit and reject over-limit files before proposing relationships.

Delegate parsed canonical inputs to a new `CanonicalInvoiceRelationshipPreview` facade in the canonical package. Return immutable per-invoice decisions: UNCHANGED, RELATIONSHIP_ONLY or HELD, with reason codes and counts. Parser/source failures are REJECTED, distinct from valid but held invoices. Include selected raw hash, planner version, complete baseline digest, proposed relationship digest, and explicit financial invariance. A missing baseline is HELD, never an addition.

The canonical planner must share the production supplier/header and CSV occurrence matching rules; do not copy them into the connector. Package-private matching returns proposed immutable states without persisting, while the existing ingest service remains the sole mutation owner. Preview permits only unchanged financial/source-date/enrichment content and structural source-reference/parent/supplier relationships. Changed amounts, quantities, dates, tax, UOM, pack, category or document context hold the entire affected invoice. Do not use balanced totals as proof that fields are unchanged. Retain absent lines.

Digest complete relevant state in deterministic order: supplier/header/line current version and logical IDs, source system/reference, authoritative raw IDs, every persisted business/enrichment field, valid/system timestamps, and duplicate/current-identity context. Include absent/ambiguous lookup outcomes, not just rows selected by an optimistic match. Canonical financial values retain exact storage scale; null differs from zero. Digest is evidence of the reviewed snapshot, not apply authorization or a completeness certificate.

## Why today's public seam is insufficient

- `CanonicalInvoiceQuery.currentInvoices()` omits canonical version IDs, source refs, raw IDs, supplier source refs and multiple persisted metadata/time fields.
- `CanonicalInventoryQuery.currentEnrichedLines()` omits line version/logical IDs, raw/source refs and temporal axes; it cannot bind full state or distinguish identical occurrences reliably.
- `InvoiceCsvRevision.match` accepts package-private canonical entities. Reimplementing its rules with public DTOs would create a second matcher.
- `CanonicalInvoiceService.recordObservationAt` combines supplier creation, scoped/legacy identity resolution and persistence; preview must not call it even inside a transaction intended to roll back.
- `CtInvoiceCsvIngestService.recordHeaderAndLines` also owns canonical input/signature mapping. Reuse requires a carefully reviewed seam, rather than silently constructing an approximately equivalent reference.

Therefore approved changes outside the new connector class are necessary before a trustworthy production preview can be implemented. Proposed extraction scope: pure canonical header/supplier identity decision plus existing CSV match planner; public narrow read-only facade; shared connector parsed-invoice-to-input mapping. No new database schema, endpoint or write behavior is required. Review that scope before editing existing files.

## Isolated rehearsal available first

Use existing real sanitized CSV fixtures and current ingest in PostgreSQL 16/Testcontainers, with source schedulers disabled. Seed legacy structural state using the established `SupplierInvoiceIdentityIntegrationTest` pattern, retain all before/after full financial/enrichment values and temporal lineage, run the unchanged ingestion pipeline, then repeat/reorder/subset it. Measure parsed, held and rejected populations against actual fixture rows. This rehearses existing transition behavior; it is not a read-only production preview and must not be presented as one.

Useful existing tests cover legacy parent/enrichment preservation, repeated-line occurrence identities, numeric-format stability, per-invoice identity/revision rollback and supplier collisions. New meaningful assertions should compare every persisted field except explicitly permitted structural/system-version changes, assert full batch rollback boundaries, and verify retry creates no additional versions. Any fixture-derived limitation must be recorded rather than replacing unavailable source evidence with fabricated acceptance.

Production evidence currently shows 6,367 unparented lines with a unique current invoice-number candidate, but that candidate count is not a relationship proposal. No production apply, source export, source pull, direct SQL repair or broad replay is authorized here. Heavy rehearsal execution waits for the shared test slot.

## Coordinated execution

All three PostgreSQL 16 rehearsal tests passed. The different-supplier legacy fixture uses a distinct enduring logical UUID, preserving the real distinction from the incoming scoped identity; two retries hold without changing histories. This is fixture-level relationship safety, not acceptance or repair of the production orphan population.

The final eight-test preview integration suite passed on PostgreSQL 16, including reordered heterogeneous holds, complete decision digests, subset retention, repeated-occurrence ambiguity and null-versus-zero quantity. The shared mapper extraction also passed existing CSV and supplier-identity regressions in the broader focused run. Full-suite results are recorded in the programme handoff.
