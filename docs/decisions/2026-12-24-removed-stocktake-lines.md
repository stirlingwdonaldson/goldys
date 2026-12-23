# Lines CTB removes from a stocktake

**Status:** Implemented 2026-12-24, awaiting owner review. Changes one rule in
[zero-valued stocktake absence](2026-12-11-ctb-zero-valued-stock-absence.md): a missing line
with a value no longer always holds the stocktake.

## Decision

- A line with a value that is missing from a new capture is retired only when the capture is
  provably complete. All of these must be true:
  - CTB returned at least one line, and the rows in the retained raw pages equal the number
    CTB advertised on every page.
  - CTB's total and every line value are present.
  - The lines add up to CTB's new total within 5 cents. The largest rounding difference across
    39 stocktakes on 23 December was 2.4 cents.
- Otherwise the stocktake stays held, and the hold says which check failed.
- Retiring sets `superseded_at` on the current row. Nothing is deleted. The capture's
  qualification lists the retired lines. A line that comes back gets a new version under the
  same identity.
- A missing line with no quantity and no value stays current, as before.
- Capture order, a moved stocktake date and a moved line date still hold. Wastage is unchanged.
- An unchanged capture is normally matched to its earlier hold and not looked at again. Holds
  made under the old rule are the exception, so stocktake 45 is decided again on the next pull.
- Stock cover uses the same rule as COGS to decide whether a count is usable
  ([short stocktakes](2026-12-23-short-stocktakes.md)). Its own check is removed.

## Evidence (production, read-only, 23 December 2026)

- **Stocktake 45:** we held 452 lines worth $50,504 against a header of $49,997. The latest
  capture has 427 of 427 advertised rows, and they agree with CTB's $49,848.95 within a cent.
  One line with a value is gone (line 640, 6 units). The other 32 missing lines are zero.
- **Stocktake 41 has a different cause and is not changed.** All 423 advertised rows arrived.
  Two have a value: $125.50 (first seen 4 November) and $1,279.74 (first seen 9 November). CTB
  still returns both, but its total counts only the second. CTB disagrees with itself, so we
  keep both lines and both figures. COGS doesn't use this count: it is far under half the
  usual value.
- **Stock cover:** the 22 December count has all eight counted kegs at quantity 0. Stock cover
  accepted it, because it still had 427 lines and more than half the usual value, so kegs read
  as empty. COGS already rejected it: 38 items worth 30% of the 15 December count have no
  quantity.
