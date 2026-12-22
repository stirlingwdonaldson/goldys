# Goldy's Metric Catalogue

Every metric below is the single, authoritative definition of that number. Two parts of Goldy's
must never compute the same named metric differently. Base metrics read resolved projections;
derived metrics are formulas over base metrics. All results carry provenance and a notice when
data is unresolved ("display + note": a figure always shows when any resolved data exists).

| ID | Name | Definition | Formula | Unit | Source | Dimensions | Grains | Permission | Missing-data |
|---|---|---|---|---|---|---|---|---|---|
| `sales.gross` | Gross sales | Resolved gross sales incl. GST; Lightspeed authoritative, CTB fallback, CASH OUT excluded ([decision](../decisions/2026-12-11-daily-sales-source.md)) | totalSales | AUD | resolved_daily_sales | — | day, week, month | reconciliation.sales | displays resolved sum; unresolved days noted |
| `sales.net` | Net sales | Resolved net sales = gross − GST | netTotal | AUD | resolved_daily_sales | — | day, week, month | reconciliation.sales | displays resolved sum; unresolved days noted |
| `sales.gst` | GST | Resolved GST | gstTotal | AUD | resolved_daily_sales | — | day, week, month | reconciliation.sales | displays resolved sum; unresolved days noted |
| `sales.food` | Food sales | Resolved food sales (product group "Food") | food | AUD | resolved_product_sales | — | day, week, month | reconciliation.sales | sum of food-group product sales; approximate (see below) |
| `sales.bev` | Beverage sales | Resolved beverage sales (non-food product groups) | bev | AUD | resolved_product_sales | — | day, week, month | reconciliation.sales | sum of non-food product sales; approximate (see below) |
| `reservations.bookings` | Bookings | Resolved bookings | bookings | count | resolved_reservation_day | service_period | day, week, month | reservations.metrics | sum (absent day = no row, not zero, unless projected) |
| `reservations.attended` | Attended parties | Resolved attended | attended | count | resolved_reservation_day | service_period | day, week, month | reservations.metrics | sum |
| `reservations.covers` | Covers | Resolved covers (guests) | covers | count | resolved_reservation_day | service_period | day, week, month | reservations.metrics | sum |
| `reservations.booked_covers` | Booked covers | Resolved booked covers (party size excluding cancelled and walk-ins) | bookedCovers | count | resolved_reservation_day | service_period | day, week, month | reservations.metrics | sum |
| `reservations.no_shows` | No-shows | Resolved no-shows | noShows | count | resolved_reservation_day | service_period | day, week, month | reservations.metrics | sum |
| `labour.scheduled_hours` | Scheduled hours | Resolved scheduled hours | scheduledHours | hours | resolved_labour_day | department | day, week, month | labour.hours | sum of non-null |
| `labour.actual_hours` | Actual hours | Resolved actual hours | actualHours | hours | resolved_labour_day | department | day, week, month | labour.hours | sum of non-null; shifts awaiting approval counted in a notice |
| `labour.cost` | Labour cost | Resolved actual cost | actualCost | AUD | resolved_labour_day | department | day, week, month | labour.cost | known total; shifts with unknown cost and shifts awaiting approval counted in notices |
| `inventory.purchases` | Invoice purchases | Resolved purchases | purchases | AUD | resolved_inventory_day | — | day, week, month | inventory.cost | sum of non-null |
| `inventory.wastage` | Wastage | Resolved wastage | wastage | AUD | resolved_inventory_day | — | day, week, month | inventory.cost | null when no wastage data at all |
| `inventory.stock_on_hand` | Closing stock | Resolved stock-on-hand | stockOnHand | AUD | resolved_inventory_day | — | day | inventory.cost | daily snapshot; period summaries unsupported |
| `product.sales_amount` | Product sales amount | Resolved product amount | amount | AUD | resolved_product_sales | product | day, week, month | reconciliation.sales | sum |
| `product.sales_quantity` | Product sales quantity | Resolved product quantity | quantitySold | units | resolved_product_sales | product | day, week, month | reconciliation.sales | sum |
| `payments.amount` | Payments taken | Resolved payment amount across all tenders | amount | AUD | resolved_payment_day | — | day, week, month | payments.metrics | sum |
| `payments.tip` | Tips | Resolved tip amount across all tenders | tip | AUD | resolved_payment_day | — | day, week, month | payments.metrics | sum |
| `deleted_sales.amount` | Deleted sales | Resolved deleted-order amount incl. GST | totalIncTax | AUD | resolved_deleted_sale_day | — | day, week, month | deleted-sales.metrics | sum |
| `sale_items.amount` | Items sold amount | Resolved line-item amount incl. GST | amount | AUD | resolved_sale_item_day | — | day, week, month | sale-items.metrics | sum |
| `sale_items.quantity` | Items sold quantity | Resolved line-item quantity | quantity | units | resolved_sale_item_day | — | day, week, month | sale-items.metrics | sum |
| `reservations.no_show_share_all_bookings` | No-shows as share of all bookings | no_shows ÷ all bookings | ratio of period sums | % | derived | — | day, week, month, total | reservations.metrics | Includes cancellations and walk-ins in denominator; null for zero or missing denominator |
| `reservations.no_show_rate` | No-show rate | no_shows ÷ expected_bookings | no_shows ÷ expected_bookings | % | derived | — | day, week, month | reservations.metrics | null when bookings = 0 |
| `reservations.booking_to_cover_conversion` | Booking-to-cover conversion | attended ÷ bookings | attended ÷ bookings | % | derived | — | day, week, month | reservations.metrics | null when bookings = 0 |
| `reservations.avg_party_size` | Average party size | covers ÷ attended | covers ÷ attended | ratio | derived | — | day, week, month | reservations.metrics | null when attended = 0 |
| `sales.average_spend_per_cover` | Average spend per cover | sales.gross ÷ reservations.covers | sales.gross ÷ reservations.covers | AUD | derived | — | day, week, month | reconciliation.sales | null when covers = 0 or gross unresolved |
| `sales.food_share` | Food share | sales.food ÷ sales.net | sales.food ÷ sales.net | % | derived | — | day, week, month | reconciliation.sales | null when net = 0/unresolved |
| `labour.hours_per_cover` | Hours per cover | labour.actual_hours ÷ reservations.covers | labour.actual_hours ÷ reservations.covers | hours/cover | derived | — | day, week, month | labour.hours | null when covers = 0 |
| `labour.cost_per_cover` | Cost per cover | labour.cost ÷ reservations.covers | labour.cost ÷ reservations.covers | AUD/cover | derived | — | day, week, month | labour.cost | null when covers = 0 or cost unknown |
| `labour.hours_variance` | Hours variance | labour.scheduled_hours − labour.actual_hours | labour.scheduled_hours − labour.actual_hours | hours | derived | — | day, week, month | labour.hours | — |
| `labour.foh_percent` | FOH labour cost % | FOH labour.cost ÷ sales.gross | FOH labour.cost ÷ sales.gross | % | derived | — | day, week, month | labour.cost | FOH = Tanda teams 1. FOH Managers, 2. Bar, 3. Floor, 4. Bussy; null when gross = 0/unresolved or no FOH cost is known |
| `labour.boh_percent` | BOH labour cost % | BOH labour.cost ÷ sales.gross | BOH labour.cost ÷ sales.gross | % | derived | — | day, week, month | labour.cost | BOH = Tanda teams 5. Kitchen Managers, 6. Kitchen, 7. KP (Admin in neither); null when gross = 0/unresolved or no BOH cost is known |
| `inventory.food_cost_percent` | Food cost % (unavailable) | Unavailable pending valuation evidence | Compatibility ID; no executable purchases/COGS ratio | % | derived | — | day, week, month | inventory.cost | always unavailable pending validated valuation evidence |
| `product.top_sellers` | Top sellers | ranked product list by summed resolved amount | ranked product list by summed resolved amount | list | derived | — | day, week, month | reconciliation.sales | items with unresolved days flagged, summing resolved rows only |

## What each metric means

Every metric is registered under a stable `MetricId` with a `MetricDefinition` contract. IDs are
stable, machine-readable, dotted strings — never physical table or Java class names. A metric also
carries persistent caveats (the `notes` field, e.g. "gross includes GST") that always render with
the metric, distinct from the runtime notices on a result, which describe data conditions for a
specific query (e.g. "2 days unresolved").

### Base metrics

Base metrics read resolved projections. They are live today and are the authoritative
post-reconciliation value: `sales.gross` / `sales.net` *are* the reconciled figure.

- `sales.gross`, `sales.net`, `sales.gst` — `resolved_daily_sales`, no dimensions, day/week/month.
- `sales.food`, `sales.bev` — `resolved_product_sales`, no dimensions, day/week/month; the food/beverage
  split is derived from curated product classification. Group `Food` (or a flat `Food` category)
  maps to food. Recognised beverage groups **or flat category names** map to beverage: Beverage,
  Beverages, Drinks, Beer, Wine, Spirits, Liqueurs, Cocktails, Soft Drinks, Non-Alcoholic
  (case-insensitive). A missing parent alone does not exclude a drink. Merchandise, cash-out,
  raffle tickets and donations are excluded from eligible sales. Other categories are unclassified;
  both daily values are missing when less than 95% of eligible absolute product revenue is mapped,
  an unclassified amount is unresolved, or no products are mapped. Genuine zero mapped sales stay zero.
  Forecast share training additionally requires 28 classified days and 80% coverage of revenue days;
  otherwise the split is unavailable with a diagnostic warning. Product values include GST; the
  forecast applies their food/(food+beverage) share to net revenue. The split remains approximate.
- `reservations.bookings`, `reservations.attended`, `reservations.covers`,
  `reservations.booked_covers`, `reservations.no_shows` — `resolved_reservation_day`, dimension `service_period`, day/week/month.
- `labour.scheduled_hours`, `labour.actual_hours`, `labour.cost` — `resolved_labour_day`,
  dimension `department`, day/week/month.
- `inventory.purchases`, `inventory.wastage` — `resolved_inventory_day`, no dimensions,
  day/week/month; `inventory.stock_on_hand` is day-only (daily snapshots; no period summary policy).
- `product.sales_amount`, `product.sales_quantity` — `resolved_product_sales`, dimension
  `product`, day/week/month.
- `payments.amount`, `payments.tip` — `resolved_payment_day`, no dimensions, day/week/month.
  Accepted payment rows remain known subtotals when durable import issues are unresolved.
  Metric notices identify affected dates; undated issues qualify every requested period.
  A later unrelated successful import does not clear these qualifications.
- `deleted_sales.amount` — `resolved_deleted_sale_day`, no dimensions, day/week/month.
- `sale_items.amount`, `sale_items.quantity` — `resolved_sale_item_day`, no dimensions,
  day/week/month.

### Derived metrics

Derived metrics are compositions of other metric results in code (a plain Java function, not a
parsed formula language). They declare no dimensions; a zero or unknown denominator yields `null`
with a notice ("no covers data" / "denominator is zero"), because no value exists.

## Display + note semantics

A metric **always displays a value when any resolved data exists**. Runtime notices explain
observed data gaps or unavailable values; an observed calendar grid does not generate a routine
warning. Unknown source completeness stays in provenance and is not a claim of verified coverage.
There is no "hide the number" mode:

- **Partial data** (some days unresolved): the value is the sum of the resolved constituents; the
  unresolved dates are recorded in `MetricProvenance.missingPeriods` and surfaced as a notice
  ("2 days unresolved"). A day is never silently zeroed — it is summed-excluded *and* flagged.
- **No resolved data at all**: the value is `null` (nothing to display) plus a "no resolved data"
  notice.
- **Derived metrics**: a zero/unknown denominator yields `null` with a notice ("no covers data" /
  "denominator is zero"), because no value exists; a partial numerator still displays with a notice.

This keeps every figure on screen with an explanation, rather than a blank tile, while still never
treating an unknown value as zero.

## Resolving ambiguity

| Ambiguous term | Resolution |
|---|---|
| **net sales** | `sales.net` — resolved net sales = gross − GST (`netTotal`). AUD. |
| **reconciled sales** | Synonym for **resolved** sales — the authoritative post-reconciliation value. `sales.gross`/`sales.net` *are* the reconciled figure. One name. |
| **POS-only sales** | **Not a business metric.** Lightspeed's raw unreconciled figure, already surfaced on the Sales screen as per-source *provenance*. Catalogue rule: business metrics are always resolved; single-source raw figures are reconciliation provenance. |
| **sales excluding refunds** | `sales.excluding_refunds` — **defined but deferred** (refunds not ingested; see §11). |
| **trading-day vs calendar-day sales** | Not distinct metric IDs — a *time-semantics* parameter. Sales metrics are queried with a `Calendar ∈ {TRADING, CALENDAR}`. Receipt attribution uses the owner-confirmed closing time plus 30 minutes in Melbourne; date-only source reports retain their supplied dates. See the time semantics below. |

## Persistent notes and version

All catalogue entries are at definition `version` `1`. The only persistent metric note carried
today is on `sales.gross`: **"gross includes GST"**.

## Deliberately deferred

- `sales.excluding_refunds` — refunds are not ingested, so no `MetricId` exists yet.
- `budget` / `forecast` comparisons — no data source.
- More detailed service-period boundaries remain undecided; regular opening hours and payment grace are confirmed in [the SRS](../srs.md#venue-hours-and-sales-attribution).
- Arbitrary department/labour dimension split — FOH/BOH are distinct metric IDs today; a free
  department dimension is a future extension, not this pass.
- Grafana-style dashboard variables — future extension; the query/panel model accommodates it
  without a rewrite.

## Data-handling corrections (15 October 2026)

`reservations.expected_bookings` counts booking records excluding cancellations and walk-ins.
`reservations.no_show_rate` uses declared no-shows over that population; pending outcomes remain provisional.
`reservations.no_show_share_all_bookings` is the explicitly requested alternative: declared no-shows divided by all booking records, including cancellations and walk-ins. It does not replace the operational rate.
`reservations.covers` is a stated-party-size attendance proxy, not verified actual arrivals.
`inventory.purchases` means Invoice purchases, never COGS. `inventory.food_cost_percent` is retained
for saved-query compatibility but returns unavailable pending valuation evidence.
`labour.cost` is labelled wages only pending source-basis confirmation; departmental percentages
retain their explicitly named gross-sales denominator. Standard dashboard percentages round to whole percentages; Ask metric-analysis tables also return an explicit two-decimal `displayValue` alongside the raw ratio.

`TOTAL` aggregates the exact inclusive requested range, anchored at its first date. Period summaries
use the same catalogue calculations as series. Missing base values yield labelled known subtotals;
ratios with incomplete coverage are unavailable until a validated uncertainty estimate can support
the owner's five-percentage-point allowance. No statistical confidence policy has yet been adopted.
Sales reporting defaults to evidenced net sales. Owner-confirmed regular hours use a 30-minute
payment grace after closing, inclusive: normally 02:00 the following morning for Monday–Saturday
and 23:30 Sunday, in Australia/Melbourne. Grace uses elapsed minutes across DST changes. Sunday
01:30 belongs to Saturday; Monday after midnight does not belong to Sunday. See
[venue hours and attribution](../srs.md#venue-hours-and-sales-attribution). Date-only source reports
retain their supplied attribution because no close instant is available to shift them safely.
Receipt recency is not business-evidence eligibility.

### Product grouping

`product.sales_amount` and `product.sales_quantity` honour the approved `PRODUCT` dimension.
Each normalized product name has its own series. No dimensions retains the aggregate across products.
An absent product/day observation stays missing, never an inferred zero. Sparse product groups
produce one qualification about recorded sales, rather than a separate incomplete-data warning for
every product. Dataset-wide absent dates and unresolved values still produce coverage warnings.
Per-product point statuses and overall missing-period provenance remain available; overall coverage
is incomplete if any returned group is missing. Sparse product observations alone do not establish
that a source delivery failed or a conflict exists.

## Execution and summary limits

Catalogue queries (REST, tools and saved dashboards, including browser exports of their
results) admit at most **3,661 inclusive days**, with years 0001–9999, before semantic
SQL or date expansion. This matches the existing ten-year source-product ranking/history
selection boundary; weekly, annual, year-to-date and decade comparisons remain supported.
`TOTAL` still scans the requested calendar for coverage, so it has the same range limit.
Each tool plan admits at most six reads, including comparison charts and summaries.
Plans and complete saved-dashboard renders reserve four calendar visits per requested day
(for operands, aggregation and trust) within a 100,000-visit budget before metric reads.
This budget counts the actual prepared reads: comparison tools include both chart
periods and both summaries; saved-dashboard comparisons remain explicitly unsupported.
A plan additionally reserves at most 40,000 output points, using 20,000 for each
PRODUCT-dimension query and daily cardinality for other queries, even at coarse grain.
Large dashboards may need shorter filters; legacy documents show an unavailable notice.

Ungrouped product scalar/TOTAL reads aggregate daily amounts and quantities in SQL,
returning at most 3,661 daily records even for larger histories. If any product has an
unknown amount/quantity, that day's corresponding aggregate stays unknown. Top-seller
queries sum known values by product in SQL with at most 100 returned products; daily
coverage and unavailable-product qualifications remain explicit. Product trust reduces
in SQL to one row per day, retaining the existing worst resolution state, a source only
when every contributing observation agrees, and latest resolution timestamp. Food/bev
queries aggregate the existing reviewed reporting view to daily sums and counts, then
use the same Java classification policy for tax/missing inputs, absolute eligible-value
coverage (including returns), 95% rounded threshold and OTHER exclusion. Larger scalar
histories are supported without loading every product observation into Java.

PRODUCT-dimension charts additionally preflight distinct product count in SQL before
reading observations. At most 100,000 group-days and 20,000 output points per product
query are allowed (coarse grains conservatively reserve daily points); unbounded group
populations fail explicitly. Grouped reads apply a SQL fetch limit of 100,001 rows as a
sentinel for the 100,000 row/calendar budget and never present truncated results.
With at most two PRODUCT queries under the plan point reservation, group expansion
adds at most 200,000 group-days to the base plan budget. These budgets reserve known
calendar passes rather than count every Java loop/derived operand operation; fixed
executor formulas and fixed tool fanout bound that multiplier.
These limits bound returned records, application allocations and calendar expansion,
not database scan/sort latency. Payment type, labour department, reservation service-period and sale-item category
reads (including their trust reads) install the same 100,001-row SQL sentinel, reject
more than 100,000 dimension rows, and never return a truncated total. Normal small
period/department populations support the full history boundary; unusually large
source-dimension populations need narrower requests or a separately measured aggregate
path. Sales and inventory resolved keys admit one row per date. The catalogue food-cost percentage metric remains withdrawn and does not read item-level
salesWithCosts data.
Representative performance measurement remains required.
The separate source-product ranking/export path retains its own existing date,
grouping/export limits and qualifications. No unbounded generic export is introduced.

Stat and summary-table widgets require a metric with approved `TOTAL` aggregation.
Closing-stock snapshots have none: new summaries are rejected and existing saved
summaries render explicitly unavailable. Daily stock charts remain supported. A
last-snapshot or other period valuation policy requires a separate business decision.

Department labour rankings aggregate known observations only. Conflict flags, observed/unresolved/absent dates and excluded departments remain visible; absent departments do not imply zero and a partial-period order is not a verified full-period ranking.
