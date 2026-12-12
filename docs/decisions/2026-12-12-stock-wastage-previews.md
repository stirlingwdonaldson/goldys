# Wastage and stocktake preview screens

The Wastage and Stocktakes screens show CTB source records to owners and managers. They
summarise those records but do not establish stock balances, movements or cost of sales.

- **Missing stays missing.** A total adds only known values and reports how many lines it
  left out. A total with no known values is empty, never $0. A week with no wastage records
  is empty in the weekly chart: nothing was recorded, which is not the same as nothing
  wasted.
- **No adding across units.** Item quantities are totalled only when every line shares
  one unit; otherwise the quantity shows as mixed units.
- **Count-to-count matching uses source identity.** Two stocktakes are compared on CTB
  stock id, else stock code, plus unit, never on product name. An item counted in several
  areas is added up per unit first. If any of those counts lacks a quantity or value, the
  item's total is unknown rather than understated. A unit change is shown as its own
  status, not as a quantity change. Lines with no stock id or code are listed but never
  matched.
- **Completeness is judged from the count, not CTB's flag.** Production showed CTB's
  full/partial flag is unreliable: counts flagged full included 148-line spot checks, a
  467-line count worth $1.4k against a usual $40k, and a 417-line count valued at $0. Three
  real weekly counts had no flag, and no count is ever locked. A stocktake is treated as a
  complete count only when it has at least 80% of the median line count and more than half
  the median positive counted value of the stocktakes in the selected range, and its value
  is above $0. The summary cards, value chart and default comparison use complete counts
  only; every count stays listed with its gaps and CTB's own flag. The thresholds are a
  display rule, not a stock policy, and a genuine large stock change would be flagged for a
  person to check rather than hidden.
- **Wastage line identity.** `resolved_classified_wastage` carries the reporting mapping
  but not the wastage record or line ids, so the query joins the current
  `canonical_wastage` row for them. Line value is `round(quantity × unit cost, 4)`, as in
  `resolved_inventory_observation`.
- **Bounded reads.** Ranges are limited to 400 days and results to 5,000 rows (500
  stocktake headers). A cut-off result carries an "Incomplete" notice.
- **Demo fixtures** deliberately include lines without cost or reason, unclassified
  items, partial stocktakes, a unit change between counts, lines without stock identity,
  and items counted in only one stocktake.
