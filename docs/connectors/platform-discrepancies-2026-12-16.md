# Platform figures against our data (16 December 2026)

Measured on 16 December 2026, 9 November–15 December 2026, from:

- the CTB Food P&L and stocktake list (read by the [platform scraper](platform-scraper.md));
- the Lightspeed Sales Summary portal report (read in the owner's signed-in browser);
- the production database, read-only.

These figures are not yet corrected anywhere. Each section states what differs, by how much,
and what is and is not established about why.

## Purchases: CTB Food P&L against our invoices

| Week (Mon) | CTB P&L purchases | Our invoice totals, inc GST | Our invoices, ex GST | Our resolved purchases (line totals) |
|---|---:|---:|---:|---:|
| 9 Nov | 37,583.93 | 37,583.93 | 35,554.53 | 35,770.52 |
| 16 Nov | 43,381.23 | 43,381.23 | 41,129.25 | 41,267.40 |
| 23 Nov | 40,714.03 | 40,714.03 | 38,418.99 | 39,415.70 |
| 30 Nov | 46,699.14 | 46,699.14 | 43,882.91 | 44,552.47 |
| 7 Dec | 30,993.18 | 30,201.10 | 28,805.41 | 29,315.37 |

- CTB's Food P&L purchases are invoice totals **including GST**. They equal our
  `canonical_invoice.total_amount` to the cent for every complete week where our pull is current.
  The scraper records them with tax basis `UNKNOWN`; it should be `INC_TAX`.
- **7–13 December: CTB holds $792.08 (inc GST) of invoices we do not.** Our newest invoice was
  recorded on 13 December at 18:00 UTC, so these are probably invoices entered or re-dated in CTB
  after our last pull. Not yet confirmed invoice by invoice.
- Our resolved weekly purchases (`resolved_inventory_day.purchases`) are the sum of invoice
  **line** totals. They are neither CTB's figure nor the invoice ex-GST total: they run
  $138–$997 a week above the ex-GST header total.
  - Seventeen invoices in these five weeks have lines that do not sum to their header, all
    brewery and wine suppliers. The largest gaps are Love Shack Brewing Co (+$1,760.23 over three
    invoices), The Mill Brewery (+$273.00) and Hop Nation (+$203.94).
  - Probable causes are WET, keg deposits or freight sitting in line totals. Not established.
- Consequence: CTB purchases are now compared with our invoice totals inc GST (same basis).
  Invoices whose lines do not sum to their header are listed by
  `GET /api/platform-figures/invoice-line-mismatches`.

## Stocktake values

| Stocktake | Date | CTB now | Our stocktake header | Our count lines summed |
|---|---|---:|---:|---:|
| 42 | 9 Nov | 46,023.24 | 46,023.24 | 46,023.24 |
| 44 | 17 Nov | 43,353.94 | 43,353.94 | 43,353.93 |
| **45** | **24 Nov** | **49,848.95** | **49,996.99** | **50,503.99** |
| 46 | 1 Dec | 42,722.07 | 42,722.07 | 42,722.07 |
| 47 | 8 Dec | 40,323.61 | 40,323.61 | 40,323.61 |
| 48 | 9 Dec | 0 | 0 | 0 |
| 49 | 15 Dec | 43,268.94 | 43,268.94 | 43,268.94 |

- **Stocktake 45 has three values.** CTB now says $49,848.95. Our header (recorded 3 December)
  says $49,996.99. Our count lines sum to $50,503.99.
  - The count was edited in CTB after we pulled it, and our pull did not pick up the edit.
  - Our lines also disagree with our own header.
- Stocktake 48 (9 December) is an empty count in CTB, valued at $0.
- The comparison reads the summed count lines, so stocktake 45 shows `DISAGREES` by $655.04.

## COGS

- CTB's Food P&L COGS (opening + purchases − closing) uses purchases **including GST** against
  stock values whose tax basis CTB does not state; they are probably ex GST.
  - If so, COGS is overstated by roughly the GST on purchases: about $1,400–$2,800 a week,
    1–1.5 points of the COGS ratio.
  - The scraper's COGS inherits this. It is recorded as CTB reports it and flagged as platform-only.
- Our app has no actual (stocktake-based) COGS to compare against. It has only CTB's theoretical
  recipe cost.

## Sales: Lightspeed portal against our data

| Week (Mon) | Lightspeed portal gross | Our Lightspeed webhook | Our resolved daily sales | CTB sales |
|---|---:|---:|---:|---:|
| 9 Nov | 156,806.27 | 156,532.21 | 156,397.21 | 155,646.31 |
| 16 Nov | 147,030.15 | 146,978.95 | 146,731.95 | 146,373.14 |
| 23 Nov | 173,425.69 | 173,282.40 | 173,055.40 | 172,398.99 |
| 30 Nov | 192,885.69 | 192,640.92 | 192,454.92 | 191,218.99 |
| 7 Dec | 173,502.02 | 173,472.81 | 173,296.81 | 172,264.94 |

- **Our Lightspeed webhook is lower than the Lightspeed portal on 20 of 37 days, and never
  higher: these are refunds, not missing sales.**
  - Gaps range from $7.00 to $133.74 a day and total $762.53 over the 37 days.
  - The 20 days are exactly the days with refund lines in our sale items, and each gap equals that
    day's refunds to the cent (for example 14 December: $20.00 gross, $18.18 net, $1.82 GST).
  - The portal's Sales Summary (and Hourly Sales) show sales **before refunds**; our export nets
    refunds into the day. Correction made 16 December, after this table was first written: the
    earlier reading ("sales closed or edited after the export ran") was wrong.
  - The comparison now adds our refunds back before comparing, so these days agree.
- Our resolved daily sales sit another $135–$247 a week below our own Lightspeed webhook.
  This is consistent with excluding `CASH OUT` items (V146). Resolved against the portal is
  therefore $205–$431 a week lower.
  - The comparison now uses our raw Lightspeed figures (plus refunds) and reports resolved minus raw
    separately, so the CASH OUT exclusion no longer reads as a disagreement.
- **CTB's sales are $657–$1,667 a week below the portal.** Day by day, CTB moves revenue between
  days. For example:
  - 11 December: CTB +$4,921
  - 12 December: −$4,419
  - 13 December: −$1,532

  This suggests a different trading-day cut-off. CTB's Food P&L revenue equals CTB's own daily
  sales exactly, so every CTB food cost and COGS ratio is computed on CTB's lower revenue.

## What this establishes

| Check | Result |
|---|---|
| CTB invoices reach us | Yes, to the cent, except the most recent week ($792.08 short) |
| Our purchase figure matches any platform figure | No: line totals are on their own basis |
| Stocktake edits reach us | No: stocktake 45 changed after our pull |
| Lightspeed sales reach us | Yes: every daily gap is that day's refunds, which the portal's Sales Summary leaves out |
| CTB revenue matches Lightspeed | No: $657–$1,667 a week lower, and shifted between days |
