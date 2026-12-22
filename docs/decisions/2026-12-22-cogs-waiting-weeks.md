# COGS weeks waiting for their stock count

**Status:** Accepted 2026-12-22 by the owner. Extends
[actual weekly COGS](2026-12-19-actual-weekly-cogs.md).

## Decision

- Each COGS week carries a status: `CLOSED`, `WAITING_FOR_COUNT` (the Monday–Wednesday
  count is still due), `NO_COUNT` (that window passed without a full count) or `INCOMPLETE`
  (counts exist but invoices or GL codes don't). The page labels the last three "Waiting for
  count", "No stock count" and "Can't close".
- A week keeps waiting while its window is open even if CTB already has an empty or part
  count. CTB creates a count at $0 and fills it in as staff enter it.
- When a period has no COGS because its week is waiting, Stock & COGS also shows the latest
  counted week from the previous eight, named as such in the tile and the COGS table. It is
  never used for a week that had no count, and nothing is estimated.
- The weeks of 26 October and 2 November 2026 stay without COGS and say there was no stock
  count: the 4 November count holds only $1,280. The owner accepted this.
- CTB stocktakes from the last seven days are also pulled at 6pm venue time every day, so a
  count entered that day closes its week the same evening. The 4am pull is unchanged.

## Why one evening pull

- Every count since September has its first entry before noon or overnight, except one
  finished at 5:37pm. Pulling through the day could store a half-entered count above the
  half-of-usual-value rule and show a wrong COGS. A count dated today says it may still
  change, and later pulls replace it under the
  [inventory publication rules](../operations/inventory-parent-publication.md).
- The pull runs daily rather than Monday to Wednesday so a failed run doesn't mark CTB as
  failing for days, and late or corrected counts are picked up.
- It is its own connector run, `ctb-stocktakes`, because the full pull takes over 30
  minutes and re-reads every count. It is skipped while a full pull is running, which reads
  the same counts. **Run now** still starts the full pull.

## Not done

- Telling a finished count from one still being entered: CTB sends no completion flag we
  have verified.
