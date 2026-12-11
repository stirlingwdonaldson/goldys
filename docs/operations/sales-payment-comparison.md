# Sales and POS payment comparison

Implementation follow-up to the [12 November investigation](../audits/sales-payment-2026-11-12/README.md). This does not deploy, change Lightspeed reports/schedules, or repair historical financial facts.

## Application behavior

Sales detail compares resolved merchandise totals by **sale-closed date** with resolved POS tender amounts by **payment-created date**. It does not establish processor or bank settlement, an unpaid customer balance, or a gift-card liability balance. The graph and section are labelled accordingly. Readable totals above the zoomable graph keep the cent-level comparison visible at desktop and mobile widths.

Aggregation preserves the source's four decimal places using safe integer units. Displayed period totals and their comparison use AUD cents, rounding half cents away from zero. Rounding happens after aggregation; individual sub-cent observations are not rounded to cents first. This is presentation/comparison precision, not a rewrite of source observations or a new tax calculation. Values beyond safe integer aggregation are unavailable rather than approximate.

Missing or invalid amounts propagate as missing. An empty source does not imply a zero total. Actual zero observations remain zero. The graph displays cents and preserves genuine one-cent differences. Source conflicts and different observed date populations remain visible even when aggregate amounts agree; equal populations alone do not certify completeness. Later payments and refunds can legitimately cross the selected period boundary.

Gift-card and manual tenders, prepaid functions and signed refunds remain included once in payment amount. Merchandise totals are already adjusted; discounts are not applied again. Deleted orders remain separate observations and are never deducted automatically. Payment tips, tendered and surcharge fields are not added to payment amount without an independently verified measure contract.

## Existing merchandise endpoint

There is no new merchandise webhook. Continue using `POST /api/ingest/lightspeed-sale-items` with the verified financial report. Its financial CSV must exclude payment joins, including `Saleline Payments Sale Number`, every `Payment Data` field and `Product Salelines Product ID`. Those headers can multiply or drop merchandise measures even when line IDs are unique; they remain rejected with `UNSAFE_REPORT_GRAIN` before canonical publication.

Receipt-number mapping is independent and uses the existing `POST /api/ingest/lightspeed-receipt-mapping` endpoint. See [separate financial and receipt evidence](lightspeed-separated-feeds.md) for headers, site scope, identity and qualifications. Do not add a payment field to the financial report to recover receipt numbers.

## Payment report validation

The payment webhook retains its original envelope before validation. Duplicate CSV headers are rejected rather than silently choosing one column. Before writing any payment, the complete report is checked for repeated canonical keys, including readable identities on rows whose values are malformed:

`(sale number, payment type code, register code, payment-created date)`

Null type/register codes normalize to empty strings, exactly as in canonical identity. Two rows with that key are ambiguous even if other fields match. The entire delivery fails with `UNSAFE_PAYMENT_GRAIN`; original bytes and a failed PARSED stage remain available in data health. This also prevents unsafe retained reports from being replayed through the payment backfill path.

One source row can legitimately contain several payments: its amount is already the grouped total and payment_count is metadata. Different tender types, registers and dates remain independent. Valid repeated deliveries are still idempotent. A differing existing fact, including metadata, is never superseded: these date-only reports carry no verified revision authority. The differing row is held row-locally (`PAYMENT_REVISION_HELD` with its record number and observed date) while new rows in the same delivery are recorded and identical rows stay idempotent; CANONICALIZED still succeeds. One `PAYMENT_REVISION_HELD` run note counts the held rows, splits financial (amount, tip, tendered, surcharge, counts, reconciled) from metadata-only changes and lists the differing field names without values. Arrival order cannot replace an accepted fact. The new guard does not sum ambiguous rows, change existing keys, overwrite previous facts to force agreement, or correct old payment history. Unexpected database/publication failures retain the existing failed-stage behavior; this is not a new whole-import transaction guarantee.

### Partial imports and explicit recovery

Row-local problems (missing identity/date/amount, invalid numeric values or wrong row width)
quarantine that row while valid rows proceed. The original envelope remains immutable. Durable
rejection metadata records the CSV record number, fixed reason and observed date; record number
zero denotes a whole-report/publication hold with unknown scope. Identical original bytes share
one hold set. A partially accepted delivery remains PARTIAL in Data health, even though its valid
rows canonicalize successfully. Unrelated successful deliveries never clear those holds.

Every original payment envelope also carries an unknown-scope pending qualification from raw
commit until its own CANONICALIZED SUCCESS/EMPTY stage commits. This includes active publication,
process interruption and startup recovery; startup does not replay payment facts or clear this hold.
Same-byte deliveries have separate pending attempts even after a previous content-scoped correction.
Correction proposals do not independently create this pending qualification. A completed successful
stage clears only that attempt's pending state; rejected rows still require explicit linked recovery.

Payment metrics and the Payments screen qualify affected known subtotals. Unknown-date holds
qualify every requested range. Sales/payment comparison is withheld while payment import issues
remain, including when no valid payment rows exist. Historical payment-derived sales publication
also refuses ranges with outstanding issues. These qualifications do not certify other source
coverage. Analytical queries involving payment data carry a conservative all-history warning;
that warning does not claim that arbitrary query filters isolate the affected dates.

An authenticated operator with explicit `connectors` WRITE permission can use:

- `GET /api/connectors/lightspeed/payment-recovery?limit=50` for the bounded outstanding queue.
- `GET /api/connectors/lightspeed/payment-recovery/{rawId}` for record numbers and reasons.
- `POST /api/connectors/lightspeed/payment-recovery/{rawId}/retry` to retry retained bytes after
  a transient processing failure.
- `POST /api/connectors/lightspeed/payment-recovery/{rawId}/correct` with the corrected original
  JSON envelope as the request body, not a wrapper or a new CSV-only format.

A correction must preserve record count/order and every already accepted payment value, and fix
all rejected rows in place. Corrected bytes are retained first. Recovery inserts missing facts, accepts identical existing
facts, and skips differing existing facts, reporting them in a `PAYMENT_REVISION_HELD` note on the correction run; a duplicate identity within the batch still fails it. Canonical publication, synchronous reporting refresh
and hold resolution plus the original completion stage share one transaction, so any failure retains the
hold and rolls back the batch. Repeating the same correction is idempotent. Retrying a delivery whose only issues are revision holds acknowledges them: missing rows are inserted, the held rows keep their existing facts and the report's holds resolve. A different correction
cannot replace an already accepted correction. No report replacement or historical overwrite is
inferred from dates, matching totals, a later unrelated delivery, or row absence.

Duplicate identities/headers and structurally unreadable reports hold the report as a whole.
Generic correction refuses these originals: retained bytes must establish the exact original
row population before a correction can preserve it. Empty, shortened or arbitrary replacement
reports cannot clear the hold. Such incidents require separately reviewed source/population
evidence and a bounded remedy; this endpoint does not provide one. Broad retained-payment
backfill and startup replay remain disabled pending an observation-order contract. Normal
scheduled redelivery does not resolve a prior hold; use the explicitly linked, row-preserving
recovery operation where eligible. No production correction or replay has been performed.

Recovery defaults are 8 MiB for both original and correction, 10,000 records and a 30-second
transaction. The settings `app.lightspeed-payment-recovery.max-bytes`, `max-rows` and
`transaction-seconds` can be raised after local capacity validation, up to hard ceilings of
64 MiB, 100,000 records and 300 seconds. Exceeding a ceiling or timing out retains the hold;
repeated retries do not bypass it. Larger reports require a separately reviewed bounded repair
route. These limits apply to recovery, not ordinary import admission.

A read-only preflight checked 32 retained payment CSVs below 5 MB, containing 49,910 rows: no repeated canonical keys were observed. This covers recent deliveries, not every historical export. The existing sanitized payment fixture and PostgreSQL integration tests verify grouped split tenders, tips, resolved totals, idempotence and retained failure evidence.

## Local verification

On 2026-12-02 the full backend run executed 2,382 tests with eight skipped and one outdated CTB raw-evidence assertion failing. After correcting that expectation and completing the recovery-race checks, all 101 selected affected tests and Spotless passed. An earlier focused CTB/payment run also passed 169 tests. The full suite was not repeated after those final changes. Frontend typecheck, lint, all 939 tests, production build and five fixture-only desktop/mobile browser tests passed. Documentation checks passed. No production replay or large-report capacity test was performed.

The original in-memory probe was repeated against all 311 observed 2026 days: all 243 exact-decimal balanced days now have zero false warnings (previously 146). The screenshot's genuine $378 discrepancy remains visible. The minimized retained-fixture reproduction passes with the corrected graph. All three isolated browser checks passed, covering desktop/mobile balanced totals and a real one-cent difference.

## Release and remaining work

Before release, complete frontend typecheck, lint, unit/component tests and production build, and backend tests/Spotless including PostgreSQL 16 integration tests. Browser checks use only intercepted fixtures, covering a real balanced-day aggregate at desktop/mobile widths and a genuine one-cent discrepancy. No test needs production writes or source credentials.

Deployment requires explicit approval. After deployment, check the actual active Lightspeed definitions and retained deliveries against these contracts. Recent retained safe deliveries do not prove an unchanged future schedule. No new webhook configuration is necessary if the current financial and mapping deliveries already match the contracts.

The four inflated screenshot receipt groups and broader affected history still need clean no-payment financial exports, stable line IDs, independent control totals and reviewed bitemporal corrections. The existing five-day historical repair tool does **not** support arbitrary monetary corrections; do not apply it as a general financial repair. Future repair implementation waits for real candidate evidence and an explicit correction scope. Do not divide amounts by payment_count as a repair rule.

Not established by this change: complete historical/source coverage, the remaining mixed-tender residual correction formula, processor/bank settlement, gift-card funding/liability reconciliation, a full historical payment-key collision audit, or unattended daily reconciliation alerts. Existing period comparisons and explicit failure states remain the operational checks; no background monitor or new financial metric is claimed.
