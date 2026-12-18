# Reporting query performance: date-bounded reporting sales and current-period indexes

**Status:** Accepted 2026-12-18.

## Problem

Production served `GET /api/reports/weekly` for one week in about 7 seconds, and some
statements were cancelled at about 9 seconds. `resolved_reporting_sales` and
`resolved_reporting_cost` aggregate every CTB product-sale fact and every Lightspeed sale
line before joining the requested week, because a `trading_date` predicate on the view
cannot reach through the outer join into the grouped evidence. The canonical tables
behind other owner-view reads (`canonical_sale_item`, `canonical_payment`,
`canonical_reservation`) had no current-row date index, so bounded reads still scanned
up to 1.9 million rows. With a Hikari pool of 10, a few such requests starved every other
page.

## Decision

- `V160` adds `resolved_reporting_sales_between(from, to)` and
  `resolved_reporting_cost_between(from, to)`. Each is the view's SQL with the date range
  applied inside every evidence CTE. They are `LANGUAGE sql STABLE` with no `SET` clause,
  so PostgreSQL inlines them and plans them like a query.
- The Lightspeed tax-evidence branch reads only days that have a Lightspeed-authoritative
  `resolved_product_sales` row. Evidence for any other day can never join, so results are
  unchanged and the branch costs nothing while CTB is authoritative.
- The views stay as they were. `resolved_reporting_review_sale` and the read-only query
  roles use them, and a function body runs with the caller's privileges rather than the
  view owner's, so redefining the views on top of the functions could change what those
  roles may read. The SQL is therefore duplicated.
  `ReportingSourceCostIntegrationTest.dateBoundedFunctionsMatchTheUnboundedViewsAtEveryRange`
  fails if the two drift; change both together.
- `V162` marks the grouped evidence CTEs (`tax_evidence`, `totals`) `MATERIALIZED` (#423).
  With stale or missing statistics the planner estimated one row on each side and
  re-aggregated the evidence once per `resolved_product_sales` row: one fixture week of
  1,034 rows took 8–9 s for sales and 2.8 s for costs, and hit the 8 s query timeout.
  Materialized, the same week takes 0.14 s and 0.12 s without statistics, and 29 ms and
  9 ms after `ANALYZE`, which is the same as the inlined CTEs. The date range is already
  inside each CTE, so materializing loses no predicate pushdown.
- `ResolvedReportingSalesQuery` (`sales`, `dailyFoodBev`, `salesWithCosts`) and the
  mapping-impact preview read the functions.
- Partial `superseded_at IS NULL` date indexes on `canonical_sale_item`,
  `source_product_sale_fact`, `canonical_payment`, `canonical_product_sales` and
  `canonical_reservation`. They key on the date alone because `resolved_sale_line` readers
  (stock cover, sale-item pages) filter by date without a source.
- `ingestion_run (source_system, connector_name, started_at DESC, id DESC)` serves the
  latest-run-per-connector lookup that every metric trust check runs. The lookup is now a
  skip scan (one index probe per connector) instead of sorting every run.
- `raw_record (payload_sha256)` serves the repeated-delivery and payment-hold joins.
- Data completeness reads each connector's sign-in state in the same statement as its
  last run and success, not one query per connector.
- Recipe costing loads `resolved_recipe` without `price_evidence` (about 20 kB of JSON per
  row, 14 MB in all). No costing or summary consumer reads it; recipe details still load
  the full row.

## Lab timings

A copy of the 17 December production database on PostgreSQL 16, as installed (128 MB
shared buffers, 4 MB `work_mem`). `EXPLAIN (ANALYZE)` execution time in ms, warm cache,
median of three after one warm-up. Before means the old SQL with the new indexes dropped
inside a rolled-back transaction.

| Query (endpoint) | Before | After |
|---|---:|---:|
| Sales with costs, 1 week (weekly report) | 5,916 | 32 |
| Sales with costs, 4 weeks (weekly report, `weeks=4`) | 5,990 | 126 |
| Daily food/beverage split, 4 weeks (food and beverage metrics) | 5,283 | 79 |
| Latest run per connector (every metric trust check; 10 per weekly report) | 48 | 0.9 |
| Published rows per source and day (data completeness) | 375 | 21 |
| Coverage start per source (data completeness) | 562 | 0.1 |
| Connector runs and sign-in state (data completeness; was 1 + 24 statements) | 21 + 24 lookups | 28, one statement |
| Sale items by category and hour (platform figures) | 179 | 3 |
| 182-day sale usage (stock cover) | 321 | 202 |
| Sale-item page count / first page (`/api/sale-items`) | 178 / 209 | 2 / 41 |
| Unresolved incident query (`/api/connectors`) | 442 | 298 |
| `resolved_recipe` fetch to client (recipe costing, stock cover) | 264–364 | 13 |

Old and new reporting output were compared in the lab for a recent week, a week a year
earlier, four weeks, a range across the 1 July financial-year boundary, single days with
partial data, and all history: `(old EXCEPT ALL new) UNION ALL (new EXCEPT ALL old)` on
the rows' text form returned no rows, with equal row counts.

## Not done

- No result cache. No version signal covers every reporting input: product mappings,
  canonical source facts and overrides change outside the dated projection generations.
  The bounded queries make a cache unnecessary for now.
- Projector and classification rebuilds still read every current sale item and payment.
  They run in the background, not on a request path.
- Stock cover's usage aggregation still reads 182 days of sale lines (~200 ms) on each
  request; its forecast call to the model service is outside the database.
