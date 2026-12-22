# Named shifts sit beside the wage facts, for the owner only

**Status:** Accepted 2026-12-22. The owner asked for each shift with its start, finish,
breaks and who worked it, seen by the owner only for now, without a wage cost per person.

## What was missing

Tanda already sent every shift with its times and breaks, but only team totals per day
were published.

## A separate record

Shifts are stored in `canonical_staff_shift` and `resolved_staff_shift` (V167), not in
`canonical_labour_entry`.

- Wages and hours come only from the labour entries, under
  [the rule for unapproved shifts](2026-12-22-tanda-unapproved-shifts.md). Names cannot
  reach a wage query or a total by accident.
- Wage publication holds a whole capture on a conflicting revision. Breaks change in
  Tanda without a new `updated_at`, so shift detail follows the latest published capture
  and never holds one. Unreadable detail on a pending shift is stored as missing.
- There is one source, so there is no manual override and no conflict state.

The first capture with no stored shifts reaches back to the coverage start once. If that
wide capture is held, the next one uses the normal window.

## Names

`include_names=true` on the roster and timesheet requests returns the person's name. The
`users` endpoint stays unread because it also returns bank, tax and birth details. A
shift without a name shows its Tanda ID.

Named shifts need `labour.shifts`, which V167 grants to owners only. They are left out of
the canonical and resolved explorers, workspace queries and Ask Goldy's tools, so names do
not reach the AI provider. Retained Tanda pages now contain names; the raw explorer that
shows them needs `connectors`, also owner-only.

## Shifts awaiting approval

They count towards wages and hours and are marked as awaiting approval. The number and
hours come from the same daily labour totals as the wages, not from the named shifts, so the
two cannot disagree. They carry no names, so anyone who can read labour hours sees them. A
shift with no start time is listed as "No start time" and is not awaiting approval, matching
what the totals leave out.

A rostered person without a timesheet is not reported as absent, because Tanda does not
match every timesheet to its roster.

## Over and under roster

`labour.hours_variance` is rostered less worked hours. Both apps read a positive value as
over the roster. They now work the difference out from the two hour totals; the metric is
unchanged.
