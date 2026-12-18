# Platform-reported figures come from a separate scraper and stay separate evidence

Owner request, 16 December 2026: read resolved figures (COGS, food cost, revenue) from
CTB and Lightspeed themselves, to check ours, to fall back on when ours are missing, and
to see figures we cannot compute. Supplier and competitor sites are a later phase.

- **Separate Python service on Scrapling**, not another Java connector: the reports are
  HTML pages and generated workbooks, and the owner asked for Scrapling. The service
  never touches the database; it posts capture bundles to a token-gated webhook, so the
  raw-ledger-first rule and the Java canonical layer are unchanged.
- **Original document travels with the figures.** The raw record is the bundle, which
  embeds the portal's bytes and their SHA-256. Figures can be re-derived from the raw
  ledger, and the backend refuses a bundle whose document does not match its digest.
- **`CTB_PORTAL` / `LIGHTSPEED_PORTAL` source systems.** Much existing logic keys on
  `CTB` and `LIGHTSPEED`; portal figures must not satisfy completeness, health or
  identity checks meant for connector data.
- **Fail closed on layout change.** Columns and rows are found by label and every report
  reconciles to its own totals before release. Selector self-healing (Scrapling's
  adaptive relocation) is deliberately not used for figures: relocating a numeric column
  by similarity could silently map the wrong value.
- **Comparison at read time, no substitution.** `PLATFORM_ONLY` marks scraper-only
  figures explicitly; `OURS_MISSING` marks where the platform value is the fallback.
  Feeding fallbacks into weekly reports and dashboards is a separate change.

## Decisions confirmed with the owner (16 December 2026)

- **Purchases are compared inc GST.** CTB Food P&L purchases are invoice totals including GST and
  equal our `canonical_invoice.total_amount` to the cent, so they are recorded `INC_TAX` and
  compared with our invoice totals summed by `invoice_date`. Invoices whose line totals do not sum
  to their ex-GST header are listed separately; they explain why resolved purchases (line totals)
  sit above the ex-GST header total.
- **Lightspeed is compared against our raw Lightspeed figures**, not resolved daily sales, and the
  resolved-minus-raw gap (the CASH OUT exclusion) is shown beside it. Measured afterwards: the
  portal's Sales Summary leaves refunds out, so our refunds are added back before comparing.
- **Fallback only where we have nothing.** A platform figure stands in only for a period with no
  figure of ours at all, and is labelled with its source; a partial shortfall keeps our figure and
  shows the difference. Built in the weekly report, separately.
- **Differences surface as weekly report row notes and the API list.** No new screen now.
- **Our own actual COGS is a separate piece of work**: from our stocktakes and invoices ex GST,
  one venue-wide weekly total, a Monday–Sunday week closed by the next stocktake within three days
  (otherwise missing). CTB's COGS, which mixes inc-GST purchases with stock, is the cross-check.
- **Edited stocktakes and late sales are re-pulled separately**: the last six weeks of CTB
  stocktakes each run, and a trailing window of Lightspeed sales.
- **More Lightspeed reports, each compared**: Reconciliation (counted against recorded takings),
  Sales by Category (against our sale items by category, the basis of the food/bev split),
  Refunds (against our refund lines), Hourly Sales (against our sale items by hour) and Wastage
  (against CTB wastage per day, reported as a difference, not an error).
- **CTB Missing Revenue dates are read; the CTB budget calendar is not.**
- **Only CTB outlet `Goldy's Tavern - DTP` is the venue.** `Goldy's - CTB` and `Goldy's - IR`
  (and `Goldy's Tavern`) are leftovers: kept, never compared.
- **The scraper signs in with the owner's own Lightspeed login**; no separate user.
