# Stock variance by Food and Bev

**Status:** Implemented 2026-12-24. The owner reviewed the first figures and chose to show Bev
without kegs and kegs as two figures, not one Bev total.

## Decision

- Goldy's uses CTB's own variance report (`Sale/GetVarianceReportData`) and does not build a
  second expected-stock calculation. CTB's report already joins purchases, wastage and recipe
  use.
- One report is fetched for each pair of consecutive usable Goldy's Tavern - DTP stocktakes.
  Usable means what COGS means ([short stocktakes](2026-12-23-short-stocktakes.md)). An
  unusable count is skipped, so the figure spans from the count before it to the count after.
- Each full CTB pull refreshes the periods that closed in the last 35 days, because late
  invoices and corrected counts change them.
- A report is published only when every advertised row arrived once and CTB's sums hold:
  - `variance = endCount - tsoh` within 0.0001;
  - `varianceAmount = variance x supplierCost` within 1 cent;
  - the rows add up to `varianceReportSummary.varianceTotal` within 5 cents.

  Otherwise the raw response is kept, the run reports the failure and the last good report
  stays current.
- Food and Bev use the COGS rule: the item's GL code, else its supplier's. Items with neither
  code are reported as Other. In-house batches do not appear in this report.
- Kegs are a separate group within Bev. CTB records few keg sales, so poured beer looks like a
  loss. The query returns how many items had no sales recorded and how much of the variance
  they make up.
- An item with no quantity in either count is not counted and is left out of the figure. The
  report shows zero for both "counted as none" and "not counted", so they can't be separated.
- An item counted at only one end stays in, because running out is a real result. The number of
  such items is returned.
- A group is missing when fewer than half its items were counted. Food is missing for this
  reason until the kitchen is counted. Missing is never shown as $0.
- The report takes dates, not an outlet. If another stocktake with a value shares either date,
  the period is missing. Every figure names its two stocktakes and their dates.
- Stock & COGS shows the newest pair of counts in or before the chosen period, looking back 35
  days, with the biggest differences by item and the earlier pairs below. Kegs carry a warning
  that the figure isn't loss while CTB has no sales for them.
- Only dollars are totalled. Items are counted in different units.
- The API uses the existing `inventory.cost` permission.

## Evidence (read-only, 23 December 2026)

Reports for 1-8 December (441 rows) and 8-15 December (421 rows) parsed in full. Every row and
both summaries passed the checks. There were no missing numbers or repeated items. The supplier
costs and raw responses are kept out of this repository.
