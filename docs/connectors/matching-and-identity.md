# Matching & Identity Strategies

The separately guarded [2025/2023 historical recovery](../operations/lightspeed-history-recovery.md)
adds thirteen original hashes, missing-only insertion and fourteen reviewed financial corrections.
Existing metadata and bitemporal history are preserved.

The [bounded five-day Lightspeed repair](../operations/lightspeed-five-day-repair.md)
uses the existing `LIGHTSPEED` receipt-line identity. Missing keys may be inserted;
only the documented sauce quantity correction may supersede an existing version,
preserving its metadata and valid-time interval. All other differences are held.

How the platform decides that two source records describe the same real-world entity, and how
identity is assigned when no source shares a common ID. This is the design artifact the
Reconciliation Engine assumes exists before any comparison logic is written (PRD Requirement 7).

All current canonical entity types are **single-source** today: each has one authoritative
source, so there is no cross-source matching to perform. The document still pins, per entity, its
logical identity, source identity, matching strategy, confidence, and the manual-resolution path —
so a second source can be added later without re-deriving these decisions.

## Reservation (`canonical_reservation`)

- **Source:** `OPENTABLE`, from the assisted-session JSON pull (`opentable-api`) or the CSV drop.
- **Logical identity:** `UUID.nameUUIDFromBytes("reservation:" + reservationId)`.
- **Source identity:** `(source_system = OPENTABLE, source_record_ref = OpenTable Reservation ID)`.
  From the JSON pull this is the response's `reservationId` (a 24-character hex string, e.g.
  `6ac9ab1b204b58f759bb1af6`). Re-pulling an unchanged reservation is a no-op; any change to a
  modelled field supersedes the current version.
- **Status (JSON pull):** `stateCategory` maps `booked`→`BOOKED`, `seated`→`SEATED`,
  `finished`→`COMPLETED`, `noShow`→`NO_SHOW`, `cancelled`→`CANCELLED`. A seated or finished
  reservation whose `primarySource` is `walkin` becomes `WALK_IN`, so `ReservationProjector` keeps
  counting walk-ins (it counts them as attended too). Unknown categories pass through upper-cased
  and count as bookings only.
- **Outcome capture:** a day's outcome counts are read as missing (null) until a successful
  OpenTable API capture refetched the day after it ended, because a `BOOKED` row only becomes
  `COMPLETED`/`NO_SHOW` at the next capture
  ([decision](../decisions/2026-12-11-opentable-daily.md)).
- **Reservation time:** `visitDate` is venue-local wall time with no offset, interpreted in
  `opentable.timezone`.
- **Matching strategy:** deterministic single source; no cross-source matching. Covers are derived
  from OpenTable party size and are **not** reconciled against Lightspeed's `Covers` metric (a
  downstream echo of the same party size).
- **Confidence:** n/a (single source).
- **Manual resolution path:** `ReservationOverrideService.save(...)` sets an override for a
  `(trading_date, service_period)`, replacing the computed covers.

## Guest (`canonical_guest`)

- **Source:** `OPENTABLE` (GuestCenter reviews, CSV drop and JSON pull). Populated from reviews,
  which are the only source carrying the clean `Guest ID`.
- **Logical identity:** `UUID.nameUUIDFromBytes("guest:" + guestId)`.
- **Source identity:** `(source_system = OPENTABLE, source_record_ref = Guest ID)`.
- **Identity ruling — no Guest ID in reservations:** the reservations CSV has **no `Guest ID`
  column** — guest identity there is name plus **masked** phone/email (`**********`). No clean
  guest row can be created from reservations: matching on name + masked PII would merge distinct
  people and split name variants. The reviews export carries the clean `Guest ID`, so
  `canonical_guest` is populated from reviews only.
- **Matching strategy:** deterministic single source keyed on `Guest ID`. Reservation → guest
  linkage is the nullable `canonical_reservation.guest_id`, left null.
- **Deferred name-matching:** reservation → guest linkage by name is deferred; it is explicitly
  *not* guessed from names now.
- **Confidence:** n/a (single source).
- **Manual resolution path:** not wired.

## Review (`canonical_review`)

- **Source:** `OPENTABLE` (GuestCenter reviews; both the CSV drop and the assisted-session JSON
  pull canonicalize).
- **Logical identity:** `UUID.nameUUIDFromBytes("review:" + reviewId)`, keyed on the source
  `Review ID` / JSON `id` — `OT-140126-…` (OpenTable) / `RT-140126-…` (Google and Facebook), with
  `source` (`OpenTable` / `Google` / `Facebook`) distinguishing the origin.
- **Source identity:** `(source_system = OPENTABLE, source_record_ref = review id)`.
- **Matching strategy:** deterministic single source; re-record supersedes on a changed fact (the
  close-and-reinsert pattern), unchanged re-record is a no-op. No cross-source matching.
- **Confidence:** n/a (single source).
- **Manual resolution path:** not wired (read-only analytics).

## Menu item (`canonical_menu_item`) — future

- **Source:** `OPENTABLE` (GuestCenter menu export; ingested raw only until slice 3).
- **Logical identity:** keyed on `Invariant ID` (stable across edits; `Item ID` changes per edit,
  so invariant is the logical key). Modifier-group children are a later design. Identity/strategy
  finalized when slice 3 lands.

## Labour entry (`canonical_labour_entry`)

- **Source:** `TANDA` replaces Deputy. Existing historical identities are unchanged.
- **Logical/source identity:** `tanda:schedule:<id>` and `tanda:shift:<id>`, derived
  from verified source IDs, never names or pay-period array positions.
- **Measures:** roster, worked and paid-leave (`LEAVE`, cost without hours) observations
  are separate. A missing counterpart does not contribute a fabricated zero. Department-days
  hold known totals and count observations with unknown hours or cost. Finished PENDING
  shifts count and are marked as awaiting approval; unpublished draft rosters are not mapped. Team names remain Tanda's native names;
  FOH/BOH % group them by the owner's mapping (11 December 2026).
- **Refresh:** the Tanda retained-page verifier binds request/window, raw hashes,
  source/run, capture-start generation and native location scope into durable V128
  receipts. Present facts, published membership and withdrawals commit atomically under one
  installation lock; corrections/moves reproject old/new dates. A prior fact inside the
  window of a complete verified capture but absent from it is withdrawn and recorded in
  `tanda_labour_capture_withdrawal`. Empty membership and stale/equal-conflicting or
  missing revisions hold the whole capture; a cost-only difference at an equal revision
  supersedes as a correction ([decision](../decisions/2026-12-16-tanda-cost-corrections.md)). Older generations hold after any newer
  publication, conservatively including disjoint windows. Direct unreceipted Tanda writes
  reject. Capture and projection start at the coverage start (23 November 2026).
- **Legacy baseline:** pre-V128 facts (null revision or native team) were accepted as the
  baseline on 11 December 2026. Any verified capture supersedes them, and their labels are
  not treated as colliding team identities. Nullable legacy fields are never backfilled.
- **Native teams/revisions:** immutable canonical versions retain `native_team_id`,
  observation `source_updated_at` and `team_updated_at` separately from the native
  display label. A label rename needs a newer observed team timestamp; colliding
  native labels between known native teams hold across all current dates while reporting
  uses label keys. These sample-observed timestamps do not establish globally monotonic
  vendor revisions. ([decision](../decisions/2026-12-11-tanda-labour.md))
- **Matching strategy:** deterministic single source; repeated timesheet envelopes
  deduplicate by shift ID and latest source update timestamp.
- **Manual resolution:** `LabourOverrideService.save(...)` replaces actual hours for
  `(trading_date, department)`; permissions remain unchanged.
- **Validation/limits:** [Tanda reporting](tanda.md).

## Named shift (`canonical_staff_shift`)

- **Source and identity:** `TANDA`, with the same `tanda:shift:<id>` and
  `tanda:schedule:<id>` identities as labour entries. The person is Tanda's user ID; the
  name is a label and never an identity.
- **Refresh:** each published capture replaces its window. Changed and absent shifts are
  superseded, so earlier versions stay in the bitemporal history.
- **Matching strategy:** a timesheet joins its roster by Tanda's `matched_schedule_id`.
  Without one, the comparison with the roster is missing.
- **Manual resolution:** none; Tanda is the only source.
- **Access:** `labour.shifts`, owner only
  ([decision](../decisions/2026-12-22-named-staff-shifts.md)).

## Invoice metadata (`canonical_invoice`)

- **Source:** CTB Custom Invoice Export CSV. The AJAX invoice feed remains raw-only.
- **Invalid identity:** placeholder invoice numbers (the observed CTB `Unknown`, plus `N/A`,
  `NA`, `None`, `Null`, `TBA`, `TBC`, blank, or a value with no letter or digit; case-insensitive)
  cannot establish a CSV invoice identity. Invoice dates before 2020-01-01 or more than 60 days
  after the Melbourne processing date (the observed placeholder is `1/10/1989`) are held the same
  way (owner decision, 11 December 2026). The invoice is held with raw evidence retained, recorded
  as an `INVOICE_IDENTITY_WITHHELD` run note and an `INVOICE_HELD_FOR_REVIEW` flag; no date is
  corrected by inference. Expected legacy supplier/line-parent ambiguities also hold only that
  invoice; unrelated invoices in the file continue. See the
  [recovery procedure](../operations/ingestion-recovery-2026-11-25.md) and the
  [11 December review](../decisions/2026-12-11-ctb-invoice-review.md).
- **Legacy merge repair (V154):** the legacy bare-number id for `Unknown` held Dog Street's
  11 Sep invoice and Garagiste's 7 Jul invoice. Dog Street's invoice now has its own scoped id
  (`name:dog street::Unknown`) with both lines; Garagiste keeps the legacy id. `INV-4416` is
  one supplier under two name spellings and stays merged. The two current 1989-dated invoices
  were superseded and flagged by the same migration. The two current `Unknown` invoices stay
  published but are flagged `INVOICE_HELD_FOR_REVIEW` (identity needs review); withdrawing them
  is an open owner decision.
- **Source identity:** supplier source code (fallback `name:<normalised supplier name>` when no
  code exists), followed by `::` and invoice number. A fallback name is visible and unverified;
  no cross-supplier alias or rename is inferred from it. Different known supplier codes remain
  separate even if their invoice numbers match.
- **Logical identity:** UUID derived from the scoped reference for new invoices. A transition
  from a legacy bare-number header retains that header's enduring logical ID when its supplier
  name matches, so already-parented children stay attached. This is a structural transition;
  it does not authorise historical value repair or invent supplier-code evidence.
- **Scope limitation:** different outlet/document contexts within one supplier/number delivery
  are rejected. Cross-delivery outlet/type identity and CTB revision semantics remain unconfirmed.
- A fresh CSV observation with an explicit supplier code can complete missing supplier
  relationship fields on the exact existing scoped identity. When business fields are
  unchanged, this creates a relationship-only successor preserving valid time and all
  financial/enrichment fields. Conflicting known links hold; name fallback alone does
  not authorize completion. This is not a number-only orphan repair.
- **Invoice/PDF and legacy routes:** the evidence link still carries invoice number. Number-only
  reads, enrichment, notes and recovery explicitly reject ambiguous numbers instead of selecting
  the first supplier. When the number is ambiguous but the PDF filename is the `PDF` value of
  exactly one current invoice, the PDF is linked to and enriches that invoice by logical id;
  PDF annotations and gap recovery remain number-keyed and are skipped on that path. CSV/PDF convergence uses the parent invoice logical ID. A future
  supplier-qualified document-viewer route is separate work; no source document is assigned by guess.

## Invoice line (`canonical_invoice_line`)

- CSV references combine the scoped invoice reference with a content signature and an occurrence
  discriminator for identical repeated lines. Reordering and identical replay retain identities;
  the signature is an export occurrence key, not a verified enduring CTB line ID.
- Parentage is `invoice_logical_id`. A legacy ordinal line can be re-keyed only through a
  one-to-one match on its existing CSV values under an unambiguous parent. Structural successors
  preserve logical identity, known valid time and PDF enrichment. Legacy values are never filled
  by inference; newly observed revisions must satisfy the acceptance checks below.
- **Default export policy:** absent lines are retained. Identical, reordered and subset deliveries
  stay idempotent. For changed occurrences, match unchanged content first, then pair a correction
  only when stock code plus normalized product name identify exactly one unmatched old and new
  occurrence. New occurrences are additions. The net amount of corrections/additions must agree
  with the change in the source ex-tax invoice header; both header observations must exist.
  This compares changes rather than assuming discounts/freight make gross line sums equal the
  header. No source amount is adjusted to balance it.
- The rounding allowance is half a cent per changed before/after line amount plus both header
  amounts, capped at five cents per invoice; it is never a percentage of invoice value. A balanced
  change is not proof of complete source population and never authorizes deleting omitted lines.
  Corrections preserve line logical identity and historical versions, retain independent PDF
  category/UOM enrichment and clear stale PDF monetary/tax enrichment. Replays create no versions.
- Header/line validation is atomic per invoice. Unmatched ambiguous corrections, unknown header
  totals and changes outside the allowance produce `INVOICE_REVISION_WITHHELD`, identified by
  one-based invoice position. Unrelated invoices continue. The run stays PARTIAL and SFTP retains
  the file for review/retry. Unexpected processing errors still stop the file.
- `app.ctb-invoice-csv.complete-invoice-snapshots=true` permits authoritative replacement only
  after source completeness is confirmed. It defaults false. Tests that exercise replacement
  declare that policy for their fixtures; it is not a production policy.
- PDF-derived facts remain marked `origin=PDF`. Their convergence is scoped to the parent ID;
  no supplier can prune another supplier's lines through a shared invoice number. Older
  number-only recovery/enrichment paths stop on ambiguous identity.
- Missing quantity and unit cost remain null; zero is retained only when observed. No pack/UOM
  conversion or return sign is guessed. Header and line tax/conversion evidence remain separate.


## Stocktake header (`canonical_stocktake`)

- **Source:** `CTB` (`ctb-stocktakes` header list, pulled daily by `CtbConnector`).
- **Logical identity:** `UUID.nameUUIDFromBytes("stocktake:" + stocktakeId)`.
- **Source identity:** `(source_system = CTB, source_record_ref = "stocktake:<id>")`.
- **Matching strategy:** deterministic single source; re-pull supersedes on
  `(source_system, source_record_ref)` (unchanged → no-op).
- **Confidence:** n/a (single source).
- **Manual resolution path:** not wired.
- Header dates accept ISO dates and the observed English `EEEE, d MMMM uuuu` format (for example Monday, 26 October 2026); malformed or conflicting weekdays fail explicitly.
- The header carries the stocktake's `stocktakeDate`; the detail payload does not, so
  `canonical_stock_count.counted_date` is resolved from this entity.

## Stock variance report (`canonical_stock_variance_report`)

- **Source:** `CTB` (`ctb-stock-variance`, pulled by the full `CtbConnector` run).
- **Logical identity:** `UUID.nameUUIDFromBytes("stock-variance:" + openingDate + ":" + closingDate)`.
- **Source identity:** `(source_system = CTB, source_record_ref = "stock-variance:<opening>:<closing>")`.
- **Lines:** `canonical_stock_variance_line`, one per `stockSupplierId`, owned by one report
  version. An unchanged report writes nothing. A changed one supersedes the whole report.
- **Food/Bev match:** `supplierStockCode` to the item's GL code, else through the supplier named on
  the two stocktakes' count lines to the supplier's GL code.

## Stock order header (`canonical_stock_order`)

- **Source:** `CTB` (`ctb-stock-orders`, `StockOrder/SearchStockOrders`, every page re-fetched and
  captured raw by each scheduled/manual `CtbConnector` run; parsed by `CtbStockOrderParser`,
  published by `CtbStockOrderRefresh` through `CanonicalStockOrderIngest`).
- **Header only.** CTB returns no order lines and no line-detail endpoint is known, so order
  quantities are not modelled; consumers can only say an order from a supplier exists.
- **Logical identity:** `UUID.nameUUIDFromBytes("stock-order:" + stockOrderId)`; the business key is
  `(source_system, stock_order_id)` (one current version enforced by a partial unique index).
- **Source identity:** `(source_system = CTB, source_record_ref = "stock-order:<stockOrderId>")`.
- **Matching strategy:** deterministic single source. A changed later observation (for example
  `status` moving from `WAIT_FOR_PDF_INV` to `INVOICE_SENT`, or a new `invoiceReferenceNo`)
  supersedes the current version; an unchanged one is a no-op. Processing receipts
  (`inventory_observation_receipt`, kind `STOCK_ORDER`) stop an older raw page processed later from
  regressing the current version.
- **Population:** published only when the advertised `totalCount` equals the distinct headers
  received across pages; a short, shifting or repeating population publishes nothing (raw pages
  stay captured) and the next run retries. Absence from a later pull does not close an order.
- **Normalisation:** `stockOrderDate` accepts ISO and `EEEE, d MMMM uuuu`; blank text (notably
  `invoiceReferenceNo: ""`) is missing; `proformaInvoiceId: -1` is missing. Totals keep source
  precision up to `numeric(14,4)`. Status values are stored as observed (seen: `INVOICE_SENT`,
  `NOT_EXPECTED`, `WAIT_FOR_PDF_INV`, `NONE`, `ACK_ELECTRONIC_INVOICE_AUTO`); their meaning is not
  certified by CTB.
- **Read path:** `semantic.StockOrderQuery` (`reconciliation.ResolvedStockOrderQuery`) returns
  current headers by order date. Historical raw pages are not replayed
  (`docs/operations/legacy-canonical-replay-holds.md`); the table fills from fresh pulls.
- **Confidence:** n/a (single source). **Manual resolution path:** not wired.

## Stock count (`canonical_stock_count`)

- **Source:** `CTB` (stocktake detail via `ctb-stocktake-detail`, refreshed with all headers by each scheduled/manual `CtbConnector` run; earlier data came from `ctb-detail-backfill`).
- **Logical identity:** `UUID.nameUUIDFromBytes("stock-count:" + stocktakeId + ":" + lineId)`.
- **Source identity:** `(source_system = CTB, source_record_ref = "stocktake:<stocktakeId>:<lineId>")`.
- **Line id ruling:** `stocktakeDetailId` is **not** a line id (only 4 distinct values across all
  lines); the per-line id is the source `id` field, which is unique only within a stocktake. The
  parent `stocktakeId` therefore anchors identity — the same "owner-scoped line id" problem the
  recipe-ingredient slice solved.
- **Date:** `counted_date` is resolved from the canonical stocktake header via `stocktake_id` (the
  detail payload carries no date). A line whose header is absent fails the canonicalization run, never
  silently skipped.
- **Matching strategy:** deterministic single source; re-record supersedes on
  `(source_system, source_record_ref)`.
- **Confidence:** n/a (single source).
- **Manual resolution path:** not wired.
- Fresh detail pages are captured raw-first, with stable parent references. Delivery checks compare advertised totals with all returned occurrences before deduplication. Within one stocktake capture, repeated `id` values are accepted only when their original UTF-8 JSON entry text is byte-for-byte identical (including unmapped fields); the first occurrence supplies canonical lineage and is published once. Different contents for the same identity, changed totals, short pages and page limits fail the affected stocktake before new counts are published. The 15 November 2026 owner-approved policy treats exact source repetitions as harmless delivery duplicates, not evidence that CTB promises a unique population. This supersedes the conservative hold recorded in the 3–4 November audit; it does not certify source completeness or header/detail value agreement. Counts retain source units and values; separate stocktakes are not summed into a current balance. Removal of a previously observed source line is not inferred from absence; count completeness remains qualified.

## Wastage (`canonical_wastage`)

Fresh parent captures must agree on explicit advertised page populations and requested
parent identity. Conflicting duplicate detail IDs hold the entire parent before writing;
identical full JSON observations publish once with first-observation raw provenance.
Existing inventory receipts preserve accepted reception order on retry, not an inferred
vendor revision order. Absence remains insufficient evidence for deletion.

- **Source:** `CTB` (wastage detail via `ctb-wastage-detail`: the scheduled `CtbConnector` pulls and
  canonicalizes the newest 60 records each run; older records come from the one-off
  `ctb-detail-backfill` run plus the stock/wastage replay).
- **Logical identity:** `UUID.nameUUIDFromBytes("wastage:" + wastageRecordId + ":" + lineId)`.
- **Source identity:** `(source_system = CTB, source_record_ref = "wastage:<recordId>:<detailId>")`,
  where `lineId` is the source's globally unique `wastageRecordDetailId`.
- **No stock code:** wastage has no `stockCode` in the source — product identity is `product_name_key`
  from `stockDesc` only (a documented limitation).
- **Date:** self-contained (`recordDate`, sent by CTB as `"Wednesday, 21 October 2026"`); no header
  entity is needed.
- **Matching strategy:** deterministic single source; re-record supersedes on
  `(source_system, source_record_ref)`.
- **Confidence:** n/a (single source).
- **Manual resolution path:** not wired.

### Receipt replay and count date lineage (16 October 2026)

Stocktake headers, stock counts and waste keep their existing source/logical identities. Each
writer records processing receipts, including unchanged observations, in
`inventory_observation_receipt` under its own kind/source/reference. A repeated receipt creates no
new fact. Previously unseen receipts older by `(raw.fetched_at, raw.id)` are retained as processed
but cannot replace a newer observation. This is deterministic reception order, not proof of CTB's
business revision or edited-export semantics; no deletion, completeness or source authority policy
is inferred from absence or age.

A COUNT processing receipt also identifies the accepted canonical header version used as its date
context. The count writer locks the current same-source header before the count and derives the
count date there, so an old caller hint cannot undo a header date correction. Reusing the latest
detail under a genuinely changed header date can append one dated count version. Reusing an older
detail cannot restore its quantity under that context. Header metadata changes without count/date
changes produce no count revision. Newly appended count versions retain `header_version_id`;
legacy rows remain unknown rather than receiving a guessed historical header association.

The flag-gated replay retains its latest-header selection but streams raw references/bytes one
payload at a time and commits each payload batch atomically. Missing referenced headers are checked
before canonical writes. Malformed detail references retain the existing visible warning/skip
behaviour. A later payload failure leaves earlier committed payloads intact; receipt guards make a
retry safe. No historical repair or production replay is run by this code change alone.

## Recipe composition

- **Source:** `CTB` (recipe cost `ctb-recipe-cost` + sale↔recipe links `ctb-sale-recipe-links`,
  canonicalized by the recipe-composition slice D; plus recipe ingredients `ctb-recipe-ingredients`,
  canonicalized by the recipe-ingredients slice). Recipe-level cost and ingredient lines are
  single-source (CTB) — no cross-source reconciliation.
- See "Recipe ingredient line" below for the line identity.
- CTB sale-recipe links retain the existing `sale-recipe-link:{positive ID}` identity.
  Negative IDs in the observed inactive `recipeId=-1` rows are not durable identities:
  preserve them in raw capture/page accounting and map products by stock code, without
  adding canonical link versions. Existing negative rows are not rewritten and absence
  does not withdraw positive links. See the [8 December decision](../decisions/2026-12-08-ctb-unlinked-observations.md).

## Recipe ingredient line (`canonical_recipe_ingredient`)

- **Source:** `CTB` (`ctb-recipe-ingredients`, ingested under the one-off `ctb-detail-backfill` run
  and replayed into canonical by the flag-gated `RecipeIngredientCanonicalizationRunner`).
- **Logical identity:** `UUID.nameUUIDFromBytes("recipe-ingredient:" + parentRecipeId + ":" +
  recipeDetailId + ":" + stockId)`. `recipeDetailId` is CTB's OWNER-scoped line id (not globally
  unique), so the parent recipe must anchor the identity; `stockId` disambiguates lines that share a
  detail id and is `null` (stringified `"null"`) when CTB sent no stock reference (a sentinel id or
  a broken link).
- **Source identity:** `(source_system = CTB, source_record_ref =
  "recipe-ingredient:{parent}:{detail}:{stock}")`, with a partial unique index
  `WHERE superseded_at IS NULL`.
- **Duplicate-line quirk:** the source repeats some lines verbatim (recipe 617 "Pickle Brine" emits
  the same `recipeDetailId` *and* `stockId` four times). The parser collapses exact-duplicate lines,
  and the current-fact uniqueness lives on `(source_system, source_record_ref)` — there is
  deliberately **no** unique index on `(parent_recipe_id, recipe_detail_id)` alone.
- **Parent vs line recipe:** `parent_recipe_id` is the recipe the payload was fetched for (from the
  raw record's `source_record_ref = "recipe:{id}"`); `line_recipe_id`/`line_recipe_name` are the
  recipe the line itself belongs to (the parent for main lines, a sub-recipe for `is_sub_recipe =
  true` lines).
- **Matching strategy:** deterministic single source; no cross-source matching. Sub-recipe lines
  carry the sub-recipe's own quantities — there is no parent usage quantity, so sub-recipe cost
  roll-up is out of scope for this slice.
- **Confidence:** n/a (single source).
- **Manual resolution path:** not wired (read-only master data).

## Payment (`canonical_payment`)

- **Source:** `LIGHTSPEED` (Insights "all-payments" scheduled-report webhook, `fetch_method=FILE_EXPORT`, `fetcher_identity=lightspeed-payments`).
- **Logical identity:** `UUID.nameUUIDFromBytes("payment:" + sourceRecordRef)`.
- **Source identity:** `(source_system = LIGHTSPEED, source_record_ref = sale_number + "|" + payment_type_code + "|" + register_code + "|" + trading_date)`. Composite because Lightspeed exposes no payment id and a single sale can be split across several tenders (same `sale_number`, different `payment_type_code`/register). Provisional — prefer a payment id if Lightspeed ever exposes one.
- **Matching strategy:** deterministic single source; no cross-source matching.
- **Confidence:** n/a (single source).
- **Observation authority:** date-only exports have no verified revision authority. Identical facts are idempotent; every differing fact (including metadata) is held without supersession, with one exception. The hold is row-local: the delivery's other rows still publish, and the held row is recorded as a `PAYMENT_REVISION_HELD` import issue plus a run note naming the differing fields (financial vs metadata-only).
- **Register rename (owner decision, 11 December 2026):** when `register_name` is the only differing field, the register code (part of the identity) is unchanged and the payment is superseded with the new name instead of held. Ordinary deliveries and insert-only retries both apply this rule, but only when the incoming report was first observed no earlier than the report behind the current version (a retry counts from the original delivery), so replaying an older report never restores an older name. A changed register code is a different identity. See [the decision](../decisions/2026-12-11-lightspeed-identity.md).
- **Trading date for prepaid and deposit tenders (owner decision, 11 December 2026):** canonical identity keeps the payment-created date. The resolved payment projection reports a payment whose type name starts with `Prepaid` or contains `Deposit` on its sale's closed date, when sale-item lines or receipt-mapping claims give exactly one closed date for that sale number. Otherwise it stays on its created date.
- **Coverage warning:** an unpublished delivery is pending until a delivery or correction with the same bytes (`payload_sha256`) has been published or resolved. Deleted-orders reports posted to the payments endpoint are not payment holds. A publication failure is recorded once per payment date in the report, so it qualifies only those dates.
- **Manual resolution path:** bounded insert-only retry/correction; see the operational contract below.
- **Report validation:** repeated sale/type/register/created-date keys in one delivery are held with `UNSAFE_PAYMENT_GRAIN` before any canonical writes, including identical rows. Null type/register codes normalize to empty strings as in canonical identity. Amount is already grouped; payment_count is not a multiplier. See [comparison and release behavior](../operations/sales-payment-comparison.md). Row-local malformed records are quarantined with immutable raw lineage while valid records proceed; partial totals remain qualified until an explicit linked, insert-only correction succeeds. See the same operational contract for bounded retry and correction endpoints.

## Deleted sale (`canonical_deleted_sale`)

- **Source:** `LIGHTSPEED` (Insights "all-deleted-orders" scheduled-report webhook, `fetch_method=FILE_EXPORT`, `fetcher_identity=lightspeed-deleted-sales`).
- **Logical identity:** `UUID.nameUUIDFromBytes("deleted-sale:" + saleNumber)`.
- **Source identity:** `(source_system = LIGHTSPEED, source_record_ref = sale number)` — the sale number is unique in the deleted-orders report.
- **Matching strategy:** deterministic single source; no cross-source matching.
- **Confidence:** n/a (single source).
- **Manual resolution path:** not yet wired.

## Sale item (`canonical_sale_item`)

- **Source:** `LIGHTSPEED` (Insights "sales-details" scheduled-report webhook, `fetch_method=FILE_EXPORT`, `fetcher_identity=lightspeed-sale-items`).
- **Logical identity:** `UUID.nameUUIDFromBytes("sale-item:" + receiptLineId)`.
- **Source identity:** `(source_system = LIGHTSPEED, source_record_ref = receipt line id)` — `salelines.id` is unique.
- **Matching strategy:** deterministic single source; no cross-source matching.
- **Confidence:** n/a (single source).
- **Manual resolution path:** bounded insert-only history recovery, and the split-tender correction below.
- **Important:** the report must be scheduled **without** the `Product Salelines → Product ID` field; that join silently drops ~92% of rows (see the 2026-10-10 design spec).
- **Report contract (11 December 2026):** a live delivery (webhook or manual CSV) without receipt line ID, sale-closed date, product quantity, total inc tax or total tax is rejected before any write. Other reviewed columns that are absent are named in a `SALE_ITEM_COLUMNS_UNOBSERVED` run note. Any `Saleline Payments`, `Payments`, `Payment Data` or `Product Salelines Product ID` column rejects the report as `UNSAFE_REPORT_GRAIN`.
- **Register:** sale items carry the register name only; the report has no register code in canonical storage. On re-observation a line takes the current name, as payments now do for the same register code.
- **Split-tender correction (11 December 2026):** payment-joined reports multiplied quantity, amount, tax, cost and adjustment measures by the sale's payment count, but not the sold price. A sale is corrected only when its line total equals its payment total times its payment count (at least 2), every line came from a retained payment-joined report, and each line's sold price times that count equals its amount. The successor version divides those measures and references the persisted correction plan.

## Source product-sale fact (`source_product_sale_fact`)

- **Source:** `CTB` (`Sale/SearchSaleItemsByDateRange`, pages ingested under the shared
  `ctb-revenue` fetcher identity). A source observation of the product-day measures CTB supplies
  (cost, food cost, discount, tax, unit price, profit) that have no universal canonical home. It is
  written by the live connector and the flag-gated `SourceProductSaleFactBackfillRunner`, and is
  never projected into a resolved view.
- **Logical identity:** `UUID.nameUUIDFromBytes("source-product-sale-fact:" + sourceSystem + ":" +
  sourceRecordRef)`.
- **Source identity:** `(source_system = CTB, source_record_ref =
  "<stockCode>@<tradingDate>[@<uniqueGroupId>]")`. `uniqueGroupId` is the source's grouping
  namespace (documented in `field-preservation.csv` as previously dropped); it is included so
  distinct rows that share a stock code and day remain distinct. This assumes `uniqueGroupId` is
  stable across re-pulls of the same product-day — unverified against production data, so revisit
  the identity if it proves unstable.
- **Trading date:** the request window, recovered from the `sale-items:<day>` raw-record reference
  or the `canonical_product_sales.raw_record_id → trading_date` provenance — never derived from
  `fetched_at` or record ordering.
- **Matching strategy:** deterministic single source; a re-record supersedes on
  `(source_system, source_record_ref)`.
- **Confidence:** n/a (single source). The cost fields are source-estimated (CTB recipe costing),
  distinct from purchasing COGS (`canonical_invoice_line`).

## Unmatched / missing data

Where a second source is absent or has no record for an entity, the resolved layer surfaces
"no data from source X" (the same pattern as the sales slice) rather than silently dropping it.
Nothing here invents a cross-source match where only one source exists.


## CTB invoice safety guard (15 October 2026)

Existing invoice-number identities are retained pending verified stable source keys. CSVs with a
single invoice number spanning different supplier code/label, outlet or document-type contexts
are rejected as ambiguous. An existing canonical invoice cannot silently change supplier label.
A supplier rename may therefore need investigation rather than automatic replacement. This guard
prevents silent merging; it is not a full issuer-aware identity model. Export completeness,
post-export corrections, Return signs and alias history remain unconfirmed. Replay of stored
fetcher deliveries is ordered by receipt time and raw-record ID; source revision precedence is
not inferred from that receipt ordering.


## Foundation repair integration (16 October 2026)

This section supersedes older number-only transition notes below the historical domain entries.
Source-product identities retain source codes. Existing hub mappings, including ACCEPTED, REJECTED
and automatic mappings, survive source refresh/rename; an explicit mapping operation is required
to change them. New name-selected hub associations are labelled NAME rather than SOURCE_CODE.
Daily canonical/resolved product sales remain name-keyed; these tables alone do not close that gap.

Product-sale replay records each `(source, source reference, raw record)` observation once, including
identical intermediate receipts. Later replay cannot manufacture a second correction history or
replace newer received evidence with an older receipt. Receipt ordering remains distinct from
unverified source-effective/revision ordering. Raw observations remain immutable; original values
and unknown business dates are not guessed. Replay processes one stored payload batch at a time.


### Invoice read and document qualification — 16 October 2026

Invoice detail, supplier breakdowns and graph navigation carry stored invoice/supplier logical UUIDs.
Number/name-only compatibility reads require uniqueness; unresolved parent lines remain unattributed.
PDF link evidence gains nullable `invoice_logical_id` in V95. New links capture the unambiguous stored
parent only when identity history has a single logical invoice. Historical links are not bulk-assigned.
A legacy link is usable on read only when the invoice's identity history is unique and its current
PDF filename agrees uniquely with that link. Qualified documents pair raw ID and filename; multiple
documents require explicit selection. No receipt-order document authority or new source matcher is
introduced. Raw PDF access additionally requires the existing `connectors` source-record grant.


## CTB product daily observations (16 October correctness increment)

New daily facts use `(source_system, trading_date, siteNumber, stockCode)`. The source product
reference is length-delimited code plus site (`unknown` when absent); the logical daily UUID also
includes source and date. Display-name normalization remains a compatibility reporting alias,
never the source identity. Source group observations retain quantity, amount, original name/site
and financial fields. Every contributing page is linked in `product_sales_contributor`.

Repeated `(site, code, uniqueGroupId)` observations within a fetched day contribute once. Inconsistent
repeats or missing code/quantity/amount reject the batch; raw receipts remain retained,
except for the narrowly qualified uncoded free modifiers described below.
`uniqueGroupId` is optional: all 954 rows in seven dated production pages inspected on
23 October 2026 have null/blank group IDs, with unique `(siteNumber, stockCode)` keys per page.
A null/blank group denotes the ungrouped product/site observation, not a missing identity.
Identical repeats contribute once; inconsistent repeats are rejected rather than summed.
Qualified daily facts are published atomically after pagination completes. The canonical writer
retains equal-value receipts and rejects already-observed/older receipt replay as new revisions.
It does not infer deletion from absence or claim that a fetched report is all business activity.

Legacy canonical rows remain immutable. On a source/day with qualified facts the name compatibility
read excludes its legacy name aggregates, preventing a second representation after a rename. All old
and new aliases for the day are reprojected. Multiple qualified products from the same source sharing
one name/day produce a conflict with unavailable values, including when a source override exists.
Cross-source equivalence and category history remain name-based compatibility, pending reviewed
hub/variant mappings; no historical repair or automatic name-based promotion is performed.

The group-financial observation ref remains code/date/group for backwards compatibility. Different
known sites colliding on that ref fail visibly instead of superseding one another. A dedicated
site-scoped transition there requires further source evidence and is not silently guessed.

### CTB report-local row IDs (23 October collision repair)

A retained 6 August report contains two ungrouped rows with the same site/code but different
names, quantities and amounts. CTB distinguishes them with `uniqueId`. In the 13 dated pages
from the 23 October run, these IDs cover `0..rowCount-1`; they are report-local row identities,
not permanent product identities. The connector retains distinct row IDs and deduplicates
identical overlapping observations by row ID within one fetched day. Changed repeats and a
mixture of identified/unidentified rows reject the day. Reports without row IDs retain the
legacy strict site/code/group deduplication rule.

Daily product totals still use site/code/date and sum the distinct observations. Source-native
facts preserve each identified row under `ctb-row:<site/code identity>@<day>:<uniqueId>`.
Only after all pages validate does one transaction replace the previous source-fact
representation for each represented product/site/day. This closes superseded versions, including
legacy facts and renumbered rows, and records a report receipt in `source_product_sale_observation`.
A day-level PostgreSQL advisory lock serializes these replacements. Older/repeated report receipts
cannot overwrite the latest representation, and legacy page replay cannot resurrect an upgraded
representation. Products absent from a report are untouched; no deletion is inferred.

Failures are collected by requested trading date and ingestion continues through the remaining
window. The run still ends PARTIAL/FAILED with the failed dates recorded. Source facts and daily
totals are not published for an incomplete/conflicting day; raw pages remain immutable.
The source-fact backfill accepts native rows only when `totalCount` proves the retained envelope
is complete. It rejects incomplete native envelopes rather than replacing a full report from one
page. Use the normal connector for paginated reports; grouping legacy pages into complete fetches
requires durable pagination/run metadata and is outside this repair.

Evidence: 2,719 retained rows were available at investigation time; 186 repeated observations
across retained dated receipts had unchanged IDs. The anonymized full failing page is
`fixtures/ctb/sale-items-row-collision.json` (118 source rows, 117 product/site totals). This is
report-local evidence, not a guarantee of ID stability on future CTB responses.

The updated Java parser/accumulator accepted all 2,719 rows across 20 retained dated pages,
with all per-page amount totals preserved. Read-only live checks also accepted the 6 August
report (118 rows / 117 products), 17 October (199 / 199), and a 1–22 October aggregate
used only to exercise pagination (364 rows over two pages / 359 products). The range probe
was never ingested or attributed to a trading day.
## Complete recipe definition and catalog observations

- Source: CTB's three per-recipe detail responses and complete folder-tree traversal.
- Definition identity: `(source_system=CTB, source_record_ref=recipe-definition:{recipeId})`.
  A single bitemporal parent owns normalized stock/usage rows for that observation;
  child identity is scoped to that observation, with source line IDs retained.
  Removed lines are absent from the successor, never deleted from history.
- Catalog identity: `(CTB, recipe-catalog)`. A complete observation owns normalized
  folders (including empty ones), parent IDs and explicit outlet allocations with
  deallocation state. Folder names are labels; folder IDs determine identity.
- Recipe names are not unique (captured recipe IDs 719 and 721 are both Jus).
  No new recipe-to-POS fuzzy matching or tolerance is introduced.
- Every observation retains the raw header/stock/usage IDs or all tree response IDs.
  Valid time is capture time; recorded time is when canonicalization occurs. These
  are observed snapshots, not claims of historical effective time in CTB.
- Same/older capture times do not replace newer observations. A later complete
  observation versions all owned rows atomically, including valid empty lists.
- Explicit sub-recipe usage retains its source `recipeAsIngredientId`, child ID,
  signed quantity, source unit, converted quantity, original batch yield/unit and
  CTB contribution cost. Flattened ingredient rows are never added a second time.
- Manual source correction/write-back is not wired. Questionable quantities stay
  source facts; derived discrepancy notices do not mutate them.

### Recipe sections, evidence and precedence (23 October extension)

Recipe-section identity is `recipe-section:{recipeId}:{section}:{success|failure}` under
CTB. Each chain uses the existing bitemporal supersession rules and authoritative raw-record ID.
The catalogue and shared lookup observations use recipe ID 0. Scalars and empty-state markers
are normalized into owned field rows; original field paths are retained. The resolved JSON
projection is disposable. A failed observation never supersedes the last successful section.

Complete composition retains its three original capture IDs. Its header, direct stock lines and
explicit usages stay atomic. Equivalent legacy reported cost fields compete by original raw
capture time, not projection rebuild time. Flattened legacy lines remain a labelled fallback;
they never replace the explicit usage graph. Catalogue names can be newer than recipe details;
a list response cannot establish cost/ingredient freshness. Source-provided dietary booleans
are observations, not inferred safety assertions. Recipe identity and reverse usage links use
CTB IDs, never names. Embedded markup becomes plain text; raw bytes remain unchanged.

## Sale receipt recipe costing (23 October 2026)

Sale costing reads current-version `resolved_sale_line` / `resolved_sale_recipe_link` SQL views
and the existing resolved recipe query. It retains POS cost separately from CTB recipe cost.
With blank product identifiers in the observed feed, match a unique `ProductNameKey`-normalized
sale name to the CTB link description. A single positive recipe ID with no explicitly inactive
link wins. Conflicting/inactive links remain unresolved; a missing linked recipe never falls
back to a similarly named recipe. Only an unassigned item (no positive source association)
may use a unique exact normalized recipe name. Preserve numeric price tokens: `$28 Steak Frites`
is recipe 722, distinct from regular Steak Frites 710. Blank names and normalization collisions
never select the first candidate. This derived association does not change CTB source links.

Measured against 21 October's 1,161 current sale lines and the retained 23 October catalogue:
951 explicit-link candidates, 169 unique exact-name candidates, 36 unmatched and 5 with
ambiguous/inactive links. The catalogue has 11 normalized-name collision keys; the special's
exact-name candidate is uniquely 722. These counts establish matching coverage, not cost
completeness or historical effective cost. Source costs retain observation date and freshness;
individual-sale margins explicitly assume ex-GST recipe costs on the owner's 23 October
instruction. `CTB_RECIPE_COSTS_EXCLUDE_GST=false` withdraws that assumption and withholds ratios.
Current recipe costs still do not establish historical actual COGS.

The sale-item parser retains final tax-exclusive revenue, pre-adjustment gross, signed aggregate
adjustment amounts, type/reason/level and promotion name in an optional `adjustment` object.
Older reports have unknown fields. Identical parsed rows repeated by tender joins collapse by
receipt ID; conflicting rows for that ID fail explicitly after raw persistence. Multiple distinct
components need a verified source grouping contract before they can be combined. Final line
revenue already includes the observed adjustments; never apply them again. The source sold-price
measure is not consistently per unit and cannot establish a discount or substitute for line total.

### Evidence constraints (27 October 2026)

CTB `parentStockCode` is retained as source context, never substituted for a blank row's own code.
Report-local `uniqueId` does not establish permanent product identity. Unknown blank rows still
reject canonical product publication after all complete pages have been retained. No new mapping,
site-0 interpretation, name-based merge or product classification follows from these observations.
Lightspeed payment-joined sale numbers do not establish safe merchandise grain. The tested
receipt-line report omits that field; a missing sale number is not reconstructed from an ID prefix.

### Lightspeed ongoing-feed receipt/staff metadata (27 October 2026)

For the same Lightspeed receipt-line identity, an absent, null or blank receipt number or
sale-closed staff name means **unobserved**, not an instruction to clear a stored value.
A transaction-scoped source/line identity lock serializes writers, including new keys. It is
acquired after a ROW EXCLUSIVE table lock, preserving the bounded repair lock order. The
canonical writer merges just these two fields from the locked current version before
comparison/version creation. Nonblank observations still replace prior values using normal
supersession. Other fields, including financial measures, retain their existing update semantics.
A new line without metadata stores null; no receipt number is inferred from its line ID.

The successor's raw ID identifies its incoming financial observation. Carried metadata comes
from the prior version chain and its raw references, not necessarily that successor's payload.
No-op deliveries create raw evidence but no extra canonical version. The merge preserves
observed values; it does not certify old metadata or restore values already lost before this fix.
Explicit source clearing and source-effective revision ordering remain unverified.

Live webhook deliveries with missing receipt/staff observations receive a durable
`SALE_ITEM_METADATA_UNOBSERVED` ingestion-failure qualification with counts only, marking the
run PARTIAL while successful canonicalization still records SUCCESS. This flags missing incoming
observations even when prior metadata is available; it is not a count of current unknown values.
Receipt-specific drill-down/costing remains incomplete for lines without a verified receipt
number. This change neither supplies a safe receipt mapping nor permits unsafe payment joins.
The report-grain rejection, report configuration, webhook authentication, schedules and historical
repair approval boundary are unchanged. No migration or automatic repair/replay is required.

### Separate receipt-group observations (2 November 2026)

Receipt mapping joins use LIGHTSPEED plus explicitly observed site, line ID and sale-closed date.
Receipt numbers are source group labels, never unique transaction keys. Canonical evidence batches
retain scope/raw provenance independently of financial rows; identical observations collapse only
in resolved reads. Different numbers/dates for one site/line remain held. Source-effective revision
ordering is unknown, so later conflicting transaction facts are retained, not silently selected.

Sales Feed SaleID and LinkedSaleID remain explicit source transaction/link observations within
the configured company and declared site. Source timestamps stay local without an inferred offset.
Missing link targets are allowed; absent rows never retract prior observations. Transaction identity
can reveal an ambiguous receipt group across import windows but cannot assign its merchandise
lines. Per-line recipe estimates remain available; transaction-specific costing totals are withheld
until a real bridge is verified. See [operations](../operations/lightspeed-separated-feeds.md).

## Lightspeed headline daily identity (2 November 2026)

The existing daily identity remains `(source_system, trading_date)`, shared across sources by
trading-date logical UUID. The corrected Insights input uses explicit **sale-closed date**,
site 96181, and already-adjusted source net/tax/gross. Reconciliation dates cannot identify those
facts, and adjustment measures are never added again. Because daily identity has no site dimension,
this input rejects any other site rather than combining venues. Changed facts supersede; unchanged
facts are reused. Raw evidence retains adjustment measures and the original envelope. Reconciliation
rules and overrides continue to choose the resolved source. No historical date cleanup or receipt
identity inference is automatic. See [the runbook](../operations/lightspeed-headline-sales.md).

### Lightspeed daily-sales source and legacy retraction (11 December 2026)

Identity is unchanged: `(source_system, trading_date)` under the trading-date logical UUID.
Insights facts whose raw `lightspeed-insights` payload has a `Reconciliation Date` column are
keyed by reconciliation date, not sale-closed date (25 facts, 26 Sep-31 Oct 2026). The owner
correction supersedes them without a successor and records `LIGHTSPEED_PAYMENTS` facts (current
payment total per trading date, GST at 1/11) for any day in the range without a sale-closed
headline fact. Re-running is idempotent; changed payment totals supersede. See
[the decision](../decisions/2026-12-11-daily-sales-source.md).

### CTB uncoded free modifiers (2 November 2026)

The latest inspected partial pull contains 12,795 sale rows, including seven uncoded
modifiers across six days. These rows carry report-local `uniqueId`, a nonblank
`parentStockCode`, description and quantity, with amount, unit price, tax, discount,
cost per unit, food cost and total food cost all explicitly zero. They remain in
the immutable raw report and count towards pagination completeness and duplicate
checks, but create no product mapping, product total or source financial fact.
Neither the description nor the parent code is substituted for the missing product
code. Uncoded rows with monetary/cost values, missing fields or missing report/parent
identity still reject the day. Complete coded rows from the same report are published.
The same batch rule applies to the existing complete-envelope source-fact backfill;
its existing multi-page replay limit is unchanged. Recovery uses a normal dated pull.


## Classification review and reporting identities (3 November 2026)

Normalized product names remain legacy browsing/reporting aliases, not cross-source identity.
Classification discovery retains every source observation; conflicting qualified native product
IDs within a source, multiple catalog refs within a source, or competing recipe IDs are held for
review. No first recipe/category is selected. A duplicate association to the same recipe alone is
not a new recipe conflict. Existing source-native facts and aliases are not merged or rewritten.

Explicit reporting policy has scopes PRODUCT_NAME (RESOLVED compatibility alias), CTB_RECIPE,
CTB_STOCK and WASTE_LINE (CTB exact source ref). A PRODUCT_NAME decision requires an observed
unambiguous alias; conflicting names need reviewed source-identity/equivalence work before
name-grain reporting can use them. Inventory never falls back to product-name classification:
wastage joins only exact line refs or its positive observed recipe ID. It has no verified stock
ID; CTB_STOCK mappings cannot be guessed onto it. Exact waste-line review takes precedence over
recipe policy, including an UNKNOWN withdrawal. Revisions retain actor, reason and effective date;
an earlier date is an explicit reporting restatement, not a source-effective fact inferred by code.

Café closure around 2022 is an owner's hypothesis, not an approved effective date. Menu names,
last sales or current recipe activity never automatically assign café membership or retirement.
See [the measured investigation](https://github.com/stirlingwdonaldson/goldys/blob/b2377f979742c74b8504f6ddf57acd3460390025/docs/audits/product-classification-2026-11-03/README.md).

### Reviewed CTB product nature without cross-site equivalence (3 November 2026)

`CTB_PRODUCT` reporting policies use the existing qualified CTB identity
`site:<native siteNumber>:code:<stockCode length>:<stockCode>`. These decisions are effective-dated
and append-only. Raw observations show native site -1 through 28 July and site 0 from 29 July;
the reason for that boundary is not established. Neither the identity matcher nor name-alias
ambiguity checks equate those sites. An inventory recipe ID is a different namespace.

For the selected CTB product/day, the reporting projection requires all contributing source rows
to have reviewed source policies of one nature and their gross/quantity totals to match the
resolved alias/day exactly. A partial, mixed or UNKNOWN source policy holds that whole alias;
it does not fall back to a name policy. With no applicable source policy, existing PRODUCT_NAME
policy remains in force. Source policies do not classify a different selected source. Tax still
requires complete matching observations in one non-null native site. No residual is allocated.

The owner-approved pet-treat policy is OTHER (recipes 371/372 corroborate Dog Street inventory);
this does not decide stock bucket, business area or lifecycle. Cafe membership and retirement
remain independent and unknown without further business evidence.

### Ongoing reporting review (3 November 2026)

Products → Reporting mappings adds an explicit owner review queue over resolved projections,
with 92-day maximum ranges and pages of at most 200 identities (the UI requests 50). Sales
rank by the sum of absolute eligible unclassified ex-GST observations, with a separate
missing-tax/unresolved view ranked by known gross. Native CTB site/code identities stay
separate; if a whole alias is held by partial/mixed/UNKNOWN source policies, every contributing
identity remains held. No native amount qualifies when the selected alias fails the existing
gross/quantity/tax checks. Zero-value unknown modifiers remain visible and unclassified.

Wastage lists exact source lines and their recorded recipe IDs, historical quantity/cost,
units, every recorded reason, and current recipe evidence with an explicit qualification.
The current canonical schema rejects undated lines; these remain source-ingestion failures
for Data health review. Missing report dates and costs stay missing.
An owner may prefill the editor with the exact line or recorded recipe, then explicitly review
dimensions, effective date, reason, impact preview and approval. Saving refreshes queue/coverage.
Exact-line UNKNOWN withdrawals still override recipe decisions. POS category corroboration by
name and CTB code-only recipe links are labelled evidence, never site/ID equivalence.

Daily sales coverage reuses `ClassifiedSalesTotals` and the unchanged 95% rule. Wastage
classification counts and recorded-reason counts are separate from sales coverage. Visible
below-threshold dates are the alert mechanism; this introduces no background monitor,
notifications, automatic classification or model approval. The queue requires all existing
category, reconciliation sales, inventory stock and inventory cost READ grants before any
read. See the [curation evidence](https://github.com/stirlingwdonaldson/goldys/blob/b2377f979742c74b8504f6ddf57acd3460390025/docs/audits/food-beverage-reporting-2026-11-03/ongoing-review/README.md).

## Weekly source-reported theoretical costs (3–4 November 2026)

`resolved_reporting_cost` matches CTB source-product observations to the selected
resolved product/day only when gross and quantity agree exactly and a single non-null
site is observed. Existing reviewed sales policies supply nature; no recipe or stock
name join is introduced. Missing matched-source tax evidence, another selected source,
zero unit-cost placeholders, inconsistent multiplication or signs withhold the affected
cost. Source estimates remain distinct from current recipe costing and actual inventory
COGS. Coverage/subtotals and seven-date completeness are described in the
[weekly-report audit](../audits/ctb-stock-cogs-2026-11-03/README.md).

## Platform portal figures (16 December 2026)

`canonical_platform_figure` holds figures as CTB and Lightspeed report them, read by the
[platform scraper](platform-scraper.md). Identity is
`(source_system, report, metric, scope, period_kind, period_start, period_end)`; the
`source_record_ref` is those fields joined with `|`. Source systems are `CTB_PORTAL` and
`LIGHTSPEED_PORTAL`, distinct from connector data. Scope is the portal's own label (CTB outlet
name, `site:<Lightspeed site id>`, `stocktake:<CTB stocktakeId>`, which matches the
`parent_source_id` of our stock count lines, `close:<Lightspeed register close number>`,
`category:<Lightspeed category name>` or `hour:<00–23>`); no outlet is matched to a venue entity.
Of the CTB outlets only `Goldy's Tavern - DTP` is the venue; the others are never compared. Values are
stored at six decimal places, so a repeated capture is the same fact. A later capture with a
different value supersedes the current fact; an older or identical one is a no-op. A figure is
never merged with, or substituted into, our own canonical facts: comparison happens at read time.
