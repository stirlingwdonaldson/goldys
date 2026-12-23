# Food and Bev COGS by CTB GL code

**Status:** Accepted 2026-12-22 by the owner. Extends
[actual weekly COGS](2026-12-19-actual-weekly-cogs.md).

## Decision

- CTB's invoice export carries a GL code per stock item (`StockGLCode`) and per supplier
  (`SupplierGLCode`). GL 500 is Food and GL 502 is Bev. They are stored in
  `canonical_gl_code`, apart from invoice lines, so a new code never revises an invoice.
- An invoice line takes its stock item's code, else its supplier's. Each invoice's ex-GST
  header amount is spread over its lines' codes by line total, so freight follows the goods.
- Whole-venue COGS is Food plus Bev (the owner's choice). Other accounts (501 linen and oil,
  503 gas and supplies, 6xx overheads such as energy, plumbing and entertainment) and lines
  with no code are left out and shown beside the week. Before this, whole-venue COGS counted
  every CTB invoice, about $30k of overheads in October to December.
- Stocktake header values are split in proportion to the counted lines' codes: the stock
  item's, else the line supplier's (by name). Counted recipes (supplier "Countable Recipes",
  all batched cocktails and syrups in December 2026) are Bev.
- The weekly count covers bar stock and a few dry goods, about $100–$700 of food against
  about $40k of bev. Kitchen stock isn't counted, so Food COGS is close to food purchases and
  assumes kitchen stock held steady (the owner's choice over leaving Food COGS missing).
- A week is missing when most of a stocktake's counted value, or more of its purchases than
  Food plus Bev, has no GL code. Before the backfill runs, every week says so.
- Food and Bev COGS % divide by their own net sales, which are missing unless 95% of sales
  are classified Food or Bev (the existing rule).

## Evidence (production, read-only, 21 December 2026)

- Invoice lines October to December: GL 500 $99k (food suppliers), GL 502 $165k (liquor,
  beer, wine), other accounts about $34k, no code about $20k (mostly migration and
  training fees, temp staff and repairs; also $1.7k of Oceanmade seafood, which has no code
  in CTB).
- Weekly DTP counts since September: by item code then supplier code then recipe, about
  $100–$270 of each roughly $43k count has no code.

## Operation

Run the backend once with `app.ctb-gl-code-backfill=true` to record codes from stored
invoice exports; later exports record them as they arrive.

## Not done

- Stock variance by category: CTB's variance report supplies expected stock but isn't ingested
  ([issue 457](https://github.com/stirlingwdonaldson/goldys/issues/457)). An earlier note here said no expected quantity existed; that was wrong.
- Weekly report and Excel rows for Food and Bev COGS.
- A code for Oceanmade (seafood) in CTB, which the owner can set there.
