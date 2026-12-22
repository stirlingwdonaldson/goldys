# Daily sales use Lightspeed without flagging differences

Owner decision, 22 December 2026: daily sales use the Lightspeed data we receive, and a
difference from Cooking the Books (CTB) is no longer a problem to review. This replaces the
"gap above max($50, 1%) is flagged" part of
[the 11 December decision](2026-12-11-daily-sales-source.md). The source order is unchanged.

On that day production listed 90 flagged days (10 April to 20 December 2026). All 90 already
resolved to Lightspeed: 18 to the webhook sales report (`LIGHTSPEED`) and 72 to Lightspeed
payments (`LIGHTSPEED_PAYMENTS`), so this changes no sales figure.

## Rule

- `resolution_rule.flag_differences` (V165, default true). When false, a priority rule keeps the
  first listed source with a known total and raises no conflict, notice or review item. V165
  supersedes the current Lightspeed-first daily rule with the same order and tolerances and
  `flag_differences` false. The startup rebuild clears the listed days.
- A day is still flagged when a preferred source delivered an unknown total (for example a
  CASH OUT line with no amount) and a later source had to be used. That is a missing figure,
  not a difference.
- A separate flag was used rather than a large tolerance: a tolerance adds a "within
  tolerance" notice to every affected day.
- An edit that omits the flag keeps the current value; a strategy other than `priority` always
  flags.

## Setting it from a conflict

"Make this a global rule" on a conflict sends `global: true` with the figure chosen. In one
transaction the backend saves the rule with that source first, then the choice for that day,
which keeps the reason. The previous order follows as fallback. For items sold the rule covers
every item (`*`), except items with their own rule. Choices made by hand for other days still win.

To flag differences again, post the rule with `flagDifferences: true` to
`/api/reconciliation/rules`; there is no control for it in either app yet.

The data-completeness comparison still records Lightspeed/CTB differences as evidence; it feeds
no review list in the owner view.
