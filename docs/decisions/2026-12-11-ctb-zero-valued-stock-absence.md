# CTB zero-valued stocktake absence and unchanged holds

A missing line with a value can now be retired when the capture is provably complete:
[removed stocktake lines](2026-12-24-removed-stocktake-lines.md).

CTB re-renders historical stocktakes from its current catalogue, so zero-count
placeholder rows appear and disappear between captures. The 9 December comparison
([stock-comparison.json](../audits/failed-run-recovery-followup-2026-12-09/stock-comparison.json))
found 696 prior members missing across 29 held parents: 695 had zero quantity and zero
line value, all 107 added members had zero quantity, and all 29 header dates matched.
Only stocktake 45 lost a valued member (line 640: quantity 6, value $507). Holding every
parent for placeholder churn left the daily CTB pull partial and added 29 failures a day.

Owner decision, 11 December 2026:

- A stocktake count capture holds only when an absent prior member has a non-null,
  nonzero quantity or nonzero line value, a present member's date moves, or the current
  header date differs from the capture's header date.
- An absent zero-valued member (null or zero quantity and null or zero line value) is
  neither withdrawn nor replaced by an invented fact. It stays current. The capture's
  qualification records how many such members were left current.
- Wastage membership rules are unchanged: any missing or moved prior waste line holds.
- A hold is an operator note rather than a run failure. When a parent's latest capture
  is a held membership/ordering hold with the same content digest (header fields and
  detail-page payload SHA-256 values, not raw record IDs) and canonical facts for that
  parent have not changed since the hold, a new observation is linked to that capture in
  `inventory_parent_capture_observation`. No new capture is created; the run still records
  the hold as a run note. New or changed held content raises `INVENTORY_PARENT_CAPTURE_HELD`
  against a new capture. Retryable
  publication failures are never reused this way.

Under this policy 28 of the 29 parents held on 9 December publish on their next complete
capture. Stocktake 45 stays held until its valued absence is reviewed. Absence still
does not establish source completeness or physical stock completion.
