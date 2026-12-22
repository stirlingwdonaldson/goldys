# Lightspeed is the daily-sales source of record

Owner decision, 11 December 2026: Lightspeed (the POS) is authoritative for daily sales.
CTB is used only for a day with no Lightspeed data. A gap above max($50, 1% of the Lightspeed
total) is flagged, not resolved by picking the larger figure. RAFFLE TIX and X- FUNCTIONS are
sales; CASH OUT is not.

Evidence (`docs/operations/data-pipeline-map.md` defects 1, 3 and 4, 11 December 2026): the
`custom/highest` rule silently switched between CTB and Lightspeed per day; 25 legacy
reconciliation-date Insights facts (26 Sep-31 Oct) stayed current, including 22 Oct at
+$8,103.09; and April-October 2026 resolved from CTB alone although Lightspeed payments existed.

**Superseded in part, 22 December 2026:** differences are
[no longer flagged](2026-12-22-lightspeed-differences-not-flagged.md).

## Rule

- V146 supersedes the current daily-sales rule with `priority` over
  `LIGHTSPEED`, `LIGHTSPEED_PAYMENTS`, `CTB`, `agreement_tolerance` 50 and the new
  `agreement_tolerance_percent` 1. The insert runs only when a current rule existed, so empty
  databases (tests, fresh installs) keep "no rule".
- A priority rule with a percentage keeps the first listed source that has a known total and
  flags the day (`has_conflict`, exception status `conflict`) when another source is unknown or
  differs by more than max(floor, percent × chosen total). The value is retained, not nulled,
  and the sales metric adds a per-day notice. Priority rules without a percentage behave as
  before.
- An override naming a source with no current fact now falls back to the rule instead of
  dropping the day. 5 and 6 Oct overrides name `LIGHTSPEED`, whose legacy facts are retracted;
  they resolve to `LIGHTSPEED_PAYMENTS` under the rule.

## CASH OUT

Headline Insights, payments and sale items all include CASH OUT lines (equal to the cent on
1-4 Dec 2026); CTB already excludes them (18 Nov: Lightspeed less $70 CASH OUT equals CTB).
The projector subtracts current Lightspeed `CASH OUT` sale lines (case- and space-insensitive)
from `LIGHTSPEED` and `LIGHTSPEED_PAYMENTS` totals per trading date. A CASH OUT line with an
unknown amount makes the Lightspeed total unknown, so the day falls to CTB and is flagged.
Sale-item changes queue the date for a daily-sales recompute every five seconds. The date is
queued only after the writer's transaction commits, because the flush runs on the scheduler
thread and would otherwise read pre-commit sale items during batch writes (the 2025 recovery,
split-tender corrections) and drop the date. Startup rebuilds every date, which covers a queue
lost on restart.

Shortcut: 2025 sale items are about 97% missing, so 2025 CASH OUT is under-deducted
(observed $52). The approved 2025 sale-item recovery corrects it on its next recompute.

## Legacy facts and the Lightspeed gap

`POST /api/reconciliation/daily-sales/lightspeed-correction?from&to` (owner write on
`reconciliation.sales`; `GET` is the dry run) supersedes legacy Insights facts without a
successor and derives `LIGHTSPEED_PAYMENTS` for days with no sale-closed headline, reusing the
Jan-Mar 2026 method (payment total, GST at 1/11). Legacy means the raw `lightspeed-insights`
payload has a `Reconciliation Date` column; `lightspeed-all-sales` history also has that column
and is not legacy. Dates with dated payment import issues are held; undated issues are reported,
not blocking, because the seven current ones are known false (defect 10). Days with neither a
headline nor payments (27 Jan, 15-17 Jun 2026) stay missing. The range must end before today.
Owner script: `bash ops/recovery/daily-sales-source-lightspeed.sh` (defaults to 2026-01-01..2026-11-01).

Payment totals use payment-created dates; prepaid functions can move between days (14/15 Nov
$2,600). Re-run the correction after payments are re-dated to the sale-closed day.
