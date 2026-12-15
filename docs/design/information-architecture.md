# Information architecture and page rules

**Status:** Accepted 2026-12-16 (local, `design/boardui-global`). Goes with
[the editorial warm decision](../decisions/2026-12-15-editorial-warm-boardui.md).

## Who uses Goldy's and what they come to do

Goldy's has two kinds of user: the pub's **owner** and its **managers**. Both are busy,
usually on a laptop between services, and want an answer more than a tool. Ranked by how
often they come and how much is riding on it ([PRD](../prd.md) puts weekly reporting first):

| # | Job | Where it is done | Clicks from Home (before → target) |
|---|---|---|---|
| 1 | See how last week went and send the weekly report | Weekly report, Excel export | 2 → 1 (export on Home) |
| 2 | Clear what is blocking the report (conflicts, failing sources) | Reconciliation, Data health | 1–2 → 1 (listed on Home with links) |
| 3 | Check how today and this week are trading | Sales | 1 → 0 (on Home) |
| 4 | Follow up their own tasks | My work | 1 → 1 |
| 5 | Ask a one-off question | Ask Goldy's | 1 → 1 (header, ⌘K) |
| 6 | Watch costs: wages, wastage, stock, invoices | Team, Kitchen and stock pages | 1 → 1 |
| 7 | Look after guests: bookings, reviews | Guests pages | 1 → 1 |
| 8 | Set up and audit data | Data quality and Tools | 1–2 → 1–2 |

Success measures: clicks from Home to each job's answer (table above), and whether a page's
first screen answers its question without scrolling at 1440×900.

## Navigation

The sidebar is grouped by what the owner is doing, in order of frequency:

1. **Read:** Today (Home), The week (weekly report), Outlook (forecasts).
2. **Act:** Needs you (My work), Reconciliation, Ask Goldy's.
3. **Desks:** Sales (Overview, Sales detail), Floor (Reservations, Reviews), Kitchen
   (Overview, Stock cover, Stocktakes, Wastage, Invoices, Products, Recipes), Labour.
   Folders expand in place.
4. **Back office** (collapsed unless needed): Data health, Resolution rules, Data
   explorer, Logs, Custom dashboards, Conversations, Flow lab, Entity map.
5. **Style guide:** Components.

Badges show open conflicts and failing sources. The sidebar is an ink panel with no
visible scrollbar, chosen from four compared looks (2026-12-16).
Every page stays reachable from ⌘K. The source
of truth is `frontend/lib/nav.ts`.

## Page template

Every report page answers its question top to bottom:

1. **Header.** Title, one sentence on what the page answers, and on the right the period
   control and at most one orange (primary) action. Other actions are outline buttons.
2. **What needs attention.** If anything blocks trust in the figures (conflicts, missing
   sources, qualifications), one callout says what and links to where it is fixed. No
   callout when nothing is wrong.
3. **The answer.** Up to four stat cards, most important first. Each card names its
   figure in sentence case, shows the value, and when possible compares it with the
   previous period in words ("Up 8% on last week"), coloured by whether that is good.
   Missing stays a dash with the reason, never zero.
4. **The shape.** One main chart. Its title states what it shows ("Net sales by day").
5. **The detail.** Tables and breakdowns, in tabs when there is more than one.
6. **Fine print.** Source notes and qualifications at the bottom.

## Visual rules

- Spacing, padding and gaps use multiples of 8px (Tailwind steps 2, 4, 6, 8, 10, 12…).
  Only `0.5` (2px) is allowed off-grid, for optical nudges. `frontend/tests/spacing-grid.test.ts`
  enforces this.
- Labels are sentence case. Small uppercase eyebrows are not used.
- The dotted stone background is fixed; content scrolls over it.
- The sidebar floats in its own ink panel, separate from the page.
- One orange action per page. Teal means good or healthy, red means failed, amber
  means a conflict to resolve.
