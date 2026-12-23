# Stocktakes that arrive short or leave items out

**Status:** Implemented 2026-12-23, awaiting owner review. Extends
[actual weekly COGS](2026-12-19-actual-weekly-cogs.md).

## Decision

- A stocktake is missing lines when its lines add up to less than 98% of CTB's total. The
  Stocktakes tab names it and doesn't call it complete, and COGS doesn't use it. Lines above
  the total don't count as missing: stocktakes 41 and 45 keep lines CTB later removed.
- COGS doesn't use a count when items worth 15% or more of the previous usable count have no
  quantity in it. The previous count must be at most 14 days older; after a longer gap the
  range may simply have changed.
- Both give the reason on the COGS week. Nothing is estimated.

## Evidence (production, read-only, 23 December 2026)

- Stocktakes 4, 6, 14, 31 and 35 are 74% to 100% short in every capture since 12 October.
  No other stocktake is short. Recovering the lines is [issue 457](https://github.com/stirlingwdonaldson/goldys/issues/457).
- The 22 December count had no kegs, wine kegs or postmix: 30% of the 15 December count's
  value. It was still above half the usual value, so it would have closed the week and
  overstated Bev COGS.
- From 5 October to 15 December the same measure was 0.5% to 8.4%. The earlier high was 12.9%
  (21 July), and 21.7% on 14 July, five weeks after the count before it.

## Not done

- Recovering the missing lines, and finding kitchen counts after September.
- Stock variance: CTB's own report supplies expected stock but isn't ingested.
