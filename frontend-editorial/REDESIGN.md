# Redesign prototype

A copy of `frontend/` for trying a different layout and look. It uses the same API
contract, demo data and pages. Nothing here replaces the approved direction in
`docs/design/ui-direction.md` until a spec is agreed.

Run it in demo mode with no backend:

```bash
cd frontend-editorial && NEXT_PUBLIC_DEMO_MODE=true bunx next dev -p 3517
```

## Starting point: who opens Goldy's, and why

Owners and managers of one pub. They aren't analysts. They open the app for a few
recurring reasons, roughly in this order of frequency and value (PRD: weekly reporting
and exports lead delivery):

| # | Job | When | Old path | Clicks (old → new) |
|---|---|---|---|---|
| 1 | "How did we go?" (yesterday, this week) | Every morning | Home: KPI grid, then a chart further down | 0 → 0, but the answer is now a sentence at the top |
| 2 | Send or check last week's report | Monday | Sidebar → Weekly report → Download Excel | 2 → 1 (Download on the front page) |
| 3 | "What needs me?" (figures to decide, failing feeds, invoices) | Daily | Home panel → Open My work → item | 2 → 1 (the item links straight from the front page) |
| 4 | "Why did X change?" | Ad hoc | Header → Ask Goldy's | 1 → 1 (pinned in the sidebar and on the front page) |
| 5 | Look ahead: bookings, forecast, stock cover | A few times a week | Three separate sidebar groups | 1 per page → Outlook desk groups them |
| 6 | Fix data plumbing (health, rules, logs) | Rarely, when something's wrong | Always-visible groups | Back office, collapsed unless something is failing |

## What changed in the layout

1. **The front page reads like a paper.** A masthead with the date and data freshness,
   then a headline sentence written from the data ("Monday took $9,880; 12 things
   need you"). The lead story is the sales trend. The right-hand column is "Needs you",
   and below it is the weekly report teaser with its download button. Then "By the
   numbers", "What sold" and "Ask Goldy's".
2. **Navigation by job, not by data source.** The sidebar went from 25 flat links in six
   groups to five reading destinations, four desks and a collapsed back office:
   - *Read*: Today, The week (weekly report), Outlook (forecasting)
   - *Act*: Needs you (my work and reconciliation), Ask Goldy's
   - *Desks*: Sales, Floor (reservations, reviews), Kitchen (stock, wastage, invoices,
     products, recipes), Labour. A desk opens to its sub-pages.
   - *Back office*: data health, rules, data explorer, logs, dashboards, labs, settings
   - *Style guide*: Components, the gallery of every shared building block
3. **Light glass styling.** A soft, fixed gradient canvas sits behind frosted-glass
   panels (`.glass` in `app/globals.css`: white at 55%, 24px blur). The sidebar floats as
   one glass pane, and the header is a translucent bar. Type is Helvetica Neue, with tight
   tracking on large sizes and an ink gradient on the front-page headline. Corners and
   spacing follow Apple: 24px panels, 16px cards, 12px inputs, pill buttons, and roomier
   page padding. The gold action is a gold gradient. Linux falls back to Liberation Sans.

   An earlier pass tried an editorial newspaper look (serif headlines, hairline rules).
   The layout came from that pass, which is why the components live in
   `components/editorial/`.

## What did not change

- The guardrails: one gold action per screen, orange conflicts, source colours for
  identity only, and missing values shown as "—" with a reason, never 0.
- Every existing route, the API layer and demo data. The new pages are
  `/dashboard` (front page) and `/components` (gallery). The other pages pick up the
  new look through the shared components. The Home tests were updated to match the new front page.

## Open questions for a real spec

- Should "Needs you" absorb Reconciliation entirely, or stay a queue on top of it?
- Is the weekly report the default landing page on Mondays?
- Ask Goldy's now accepts `/ask-goldys?q=` to prefill the composer (never auto-sent).
  It covers the legacy chat only, not the Pi workspace.
- A global period picker still needs period-aware reporting endpoints.
