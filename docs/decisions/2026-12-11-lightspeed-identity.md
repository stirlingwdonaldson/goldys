# Lightspeed identity, dating and correction rules

Owner decisions of 11 December 2026 for the Lightspeed feeds, with the evidence that
shaped each rule. Measurements are read-only production queries from the same day.

## Register renames

Looker relabels old rows with a register's current name while the code stays the same
(`Bar_3`, `Goldy_s_3`, `Goldy_s_1`). Payments held 260 rows for this on 9-10 December.
The owner chose the new name. `CanonicalPaymentService` now supersedes a payment when
`register_name` is the only differing field; any other difference is still held.

"The new name" means the name from the most recently observed delivery, not the most
recently processed one. Deliveries overlap three-day windows and a recovery retry replays
an old report after newer deliveries may have applied a later name. A rename is therefore
taken only when the incoming evidence was first observed no earlier than the evidence
behind the current version; otherwise the row counts as already current. First observed
is the earliest `fetched_at` of a payments delivery with the same bytes, and a recovery
correction counts from the original delivery it resolves (`ingestion_payment_resolution`),
because a retry stores the old bytes again as a new raw record with a fresh `fetched_at`.
`recordMissing` takes the original raw id for that reason.

Sale
items already took the new name on re-observation. They keep the name only: carrying the
register code would add a canonical column and a supersession of every re-observed line
for a value no metric reads. Shortcut: name-only register identity on sale items; add the
code if a register drill-down must survive two registers sharing a name.

## Prepaid and deposit payments

Payments carry the payment-created date; the export has no sale-closed date. Three
prepaid sales were created a day after the sale closed (5,300 in total, for example
SP-29 1114012416, 2,600 on 14/15 November). The owner chose the closed date. Canonical
identity keeps the created date, because it is part of the payment reference and
changing it would orphan the existing facts. The payment projection moves the amount to
the closed date when sale lines or receipt-mapping claims give exactly one closed date.
Ambiguous or missing evidence keeps the created date. Dates linked by a moved payment
are recomputed together. V148 indexes the prepaid rows so the lookup does not scan every
payment. Shortcut: a closed date that arrives only after the last payment re-delivery is
applied at the next projection of that date (deliveries repeat for three days, and every
deploy rebuilds projections).

## Payment coverage warning

The warning applied to every period because seven undated "pending" rows never cleared.
Pending is now keyed by payload hash: a delivery is not pending once any delivery or
correction with the same bytes has published or been resolved. This matches the run
rule that a later run closes an earlier failure only when it published the same bytes.
A deleted-orders report posted to the payments endpoint (header has
`Deleted Orders Order Opened Date` and no `Payments Sale Number`) is not a payment hold.
A publication failure is recorded per payment date in the report, not as one undated row.

The 10 October history backfill (sha `707ff503…`, raws `53b7b0ee`, `d4cf37cd`,
`f31f644b`) never recorded a successful canonical stage. Its 972,820 rows were compared
with current payments by identity and amount: all are present with equal amounts.
V149 records that verification as a resolution, so the backfill stops qualifying every
period. After V149 the pending set is empty.

## Split-tender sale lines

Before 27 October, sale-item reports joined payments. Looker multiplied each line's
quantity, amount, tax, cost and adjustment measures by the number of payments on the
sale. It did not multiply the sold price. 752 current sales are exact multiples of their
payments. In 748 of them the multiplier equals the payment count, every line came from
one of 15 retained payment-joined reports, and every line's sold price times the count
equals its amount (5,711 lines). Unit cost against the same product in the same month
confirms cost was multiplied (2,781 of 3,344 lines match only after dividing).

The correction divides those measures and keeps the sold price, names, dates and old
versions. It is a preview/apply operation bound to a plan hash; the plan is persisted
as a raw record and the new versions reference it. The four sales whose multiple is not
the payment count are left for review. The 27 October grain guard already rejects
payment-joined reports on every write path; it now also rejects `Payments` columns.

## Missing values and report drift

Projectors and deleted-sale ingest replaced a missing amount with 0. A missing amount
now fails the projection (visible in projection health) or rejects the deleted-sale
delivery. Canonical payment and deleted-sale totals are NOT NULL and live sale-item
ingest rejects missing quantity or amount, so none exists today (0 of 1,551,795 lines).

A live sale-item report without quantity, total inc tax or total tax is rejected by name
before any write. Other reviewed columns that are missing are named in a run note rather
than silently nulled (`SALE_ITEM_COLUMNS_UNOBSERVED`, a `NEEDS_REVIEW` note in
`FailureTaxonomy`: those fields are unknown for the delivery). The 2025 history exports have only nine columns and use the
manifest path, which keeps its own contract.
