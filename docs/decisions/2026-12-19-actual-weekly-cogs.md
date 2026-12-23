# Actual weekly COGS from our stocktakes and invoices

**Status:** Accepted 2026-12-19. Implements issue #366 under the owner's 16 December
decision in [platform portal figures](2026-12-16-platform-portal-figures.md).

## Decision

- `ActualCogsQuery` returns one venue-wide figure per Monday–Sunday week:
  opening stock + CTB invoice purchases ex GST (by invoice date) − closing stock.
- A week closes on the first usable CTB stocktake dated Monday to Wednesday after its
  Sunday. Its opening stock is the stocktake that closed the week before (Monday to
  Wednesday of the week itself). A Sunday count closes nothing.
- A stocktake is usable when its header value is above zero, it isn't marked partial, its
  outlet is `Goldy's Tavern - DTP`, and its value is at least half the median of the other
  usable counts within 56 days. `is_partial` unknown (null) is accepted, so an unflagged
  count still closes a week.
- The outlet and half-median rules came from the first real run on 19 December. Three
  counts nobody had flagged partial gave six weeks a wrong COGS: stocktake 27 ($1,356,
  outlet `Goldy's - CTB`) and 35 ($60,857, no outlet) were taken the same day as the
  weekly count and came first by ID, and 41 ($1,280 on 4 Nov) was an incomplete weekly
  count. Every regular weekly count is for `Goldy's Tavern - DTP`. If CTB renames that
  outlet, every week shows "no usable stocktake … is for <new name>" instead of a wrong
  figure, and the constant in `ActualCogsQuery` needs changing.
- Stock value is the header `total_stock_value`, not the sum of count lines. The header is
  CTB's own stocktake total and the closer of the two to what CTB shows now; for stocktake
  45 the lines ran about $500 higher (issue #366).
- Purchases are missing, not partial, when the invoice pull hasn't passed the Sunday or any
  invoice in the week has no ex-GST amount.
- Any missing operand leaves COGS missing with a reason; nothing is estimated.
  [Waiting weeks](2026-12-22-cogs-waiting-weeks.md) are told apart from uncounted ones.
- COGS % divides by net sales ex GST from every department, only when all seven days have
  net sales. Stock covers every department too, so neither side is split.
- CTB's Food P&L COGS for the same week is returned beside ours with the difference. It
  stays a cross-check: CTB adds purchases including GST.

## Not done

- Stock variance by category: CTB's variance report supplies expected stock but isn't ingested
  ([issue 457](https://github.com/stirlingwdonaldson/goldys/issues/457)). An earlier note here said no expected quantity existed; that was wrong.
- Food/Bev COGS followed on
  22 December ([decision](2026-12-22-food-bev-cogs-by-gl-code.md)), which also narrows
  whole-venue COGS to GL 500 and 502.
- Weekly report and Excel rows for actual COGS.
