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
- **Like-for-like comparison.** The default comparison and the value chart use full
  stocktakes as reported by CTB; partial counts and counts of unknown coverage are left
  out of the chart and used for comparison only when the user picks them.
- **Wastage line identity.** `resolved_classified_wastage` carries the reporting mapping
  but not the wastage record or line ids, so the query joins the current
  `canonical_wastage` row for them. Line value is `round(quantity × unit cost, 4)`, as in
  `resolved_inventory_observation`.
- **Bounded reads.** Ranges are limited to 400 days and results to 5,000 rows (500
  stocktake headers). A cut-off result carries an "Incomplete" notice.
- **Demo fixtures** deliberately include lines without cost or reason, unclassified
  items, partial stocktakes, a unit change between counts, lines without stock identity,
  and items counted in only one stocktake.
