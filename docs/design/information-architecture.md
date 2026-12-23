# Information architecture: owner view

**Status:** Accepted 2026-12-16. Replaces the earlier version of this document,
which described the current `frontend/` app. This document governs the rebuilt app (see
[the stack decision](../decisions/2026-12-16-owner-view-rebuild-stack.md)) and was settled
in a first-principles design session with the owner.

**Scope: structure, not appearance.** This document fixes what is on each page, in what
order, how pages connect and how many clicks each job takes. It deliberately says nothing
about visual design: colour, typography, spacing, radii, shadows, motion and every other
value that would be declared in CSS belongs to
[the visual-language decision](../decisions/2026-12-16-owner-view-visual-language.md). Words
such as "primary action", "largest" or "partial indication" describe a role or a rank, not a
specific style.

## Who and when

- **One persona: the accountable lead.** This is the owner or general manager who runs
  the pub. They need oversight of everything, but they think about strategy: are we on track,
  why not, and what do we change? Owner and GM share one layout; differences between them
  are permissions, not structure. As of December 2026 they are the only people who sign
  in, so kitchen, stock and data jobs are theirs too. Floor and shift-manager views come later.
- **Primary moment: the weekly review.** A desk, 10–20 minutes. The daily glance ("is
  anything on fire?") must be answered by the top of Home without a click.
- **Desktop-first.** The top of Home must also read on a phone.

## Design heuristics this structure follows

Use these to judge any change:

- **Frequency and importance set position and size.** More frequent jobs take fewer
  clicks. Higher-level, more important information comes first on the page and is
  larger. Size decreases down the page.
- **Home is an answer, not a menu.** It reads as a briefing: verdict → what needs
  you → why → what you can still change → everything else. A grid of equal-weight tiles
  that the user has to interpret does not meet this.
- **Information scent and recognition over recall.** Navigation labels name the things
  the owner already talks about.
- **Consistency.** Every area page uses the same template, so the user learns positions once.
- **Progressive disclosure.** Data plumbing (sources, conflicts, audit) is present but
  last and collapsed.
- **Don't tell people what they already know.** Every label, qualifier and note must carry
  new information. Ask: would they miss it if it were gone? (Example: "4 of 7 trading days"
  on this week's header is redundant.)
- **Never hide absence or conflict.** A missing value is never shown as zero.

## Calendar

- Weeks run Monday to Sunday.
- The financial year runs 1 July to 30 June.
- A trading day ends at close, not midnight. Sales at 12:40am Sunday count as Saturday.

## Comparisons and the verdict

- **Headline metrics (the verdict):** Net sales, Labour % and Prime cost %.
  - Prime cost % shows a placeholder until COGS exists.
  - Labour % carries its qualification until labour is validated for the weekly report.
    Labour data starts in November 2026, so Labour % has no last year until November 2027.
    Until a Labour % target exists it shows no comparison, only "No target set" linking to
    Plan › Targets; it is never compared with earlier weeks instead.
  - COGS % sits one level below prime cost.
- **Comparison order:** target first and most prominent, then last year, then forecast.
  When no target is set, last year becomes the primary comparison.
- **Food / Bev / Both:** every headline and area figure can be viewed as Food, Bev or
  Both. This is the first breakdown, ahead of day, category or anything else.
  - Labour is the exception: Labour % exists only for Both. Under Food or Bev its tile
    keeps its place and says "Labour isn't split by Food and Bev"
    ([decision](../decisions/2026-12-16-labour-percent-not-split-by-food-and-bev.md)).
- **Unfinished periods are judged like-for-like.** Actual to date is compared with target
  to date. The target is split into days using last year's day-of-week shape, so
  Saturday carries more than Monday.
  - Two methods are never used: partial actual vs the full-period target, and a
    straight-line run rate.
  - A projected landing ("on pace for $107k vs $105k") appears under the headline,
    clearly marked as a projection. It stays hidden until the forecast is validated.
  - Ratios (Labour %, Prime cost %) count only days where every input is complete.

## Data trust states

These are three distinct states. Each needs its own shared component.

| State | When | Treatment |
|---|---|---|
| **Partial** | A figure is missing data it should have, e.g. Tanda has not sent Thursday | Show the partial figure, with a visual indication that it is partial and a short note next to the affected number ("Wages: Thursday missing"). The normal, still-in-progress current week is **not** partial. |
| **Not yet available** | A capability in target scope has no data source or calculation yet, e.g. Prime cost % | Same size and position as the real element. No number, no fake chart, no loading skeleton. States what is missing and what unlocks it ("Needs stock valuation from Cooking the Books"). |
| **Under development** | A section is planned but needs connectors not yet scoped | A section or page labelled "Under development", with one line on what it will show. Used once, at the section, never repeated on individual controls. |

A data problem appears on Home only as the small note next to the affected number. Fixing
data problems happens under Data, by the owner or GM.

A figure's source notes (what it is based on, what is qualified, where a target came from)
show in its tooltip wherever the figure appears: the verdict, Last week, area headlines and
Plan › Targets. A figure with no notes shows no extra mark.

Freshness has no standing timestamp on the page. A late or missing source shows as that
partial note; each verdict figure's tooltip says when it was last updated.

## Navigation

Model: **jobs first, then areas, then data.** The model was chosen over five alternatives
(question-based, domain-only, time-horizon, hub-and-spoke, department-based), because it is
the only one that does well on information scent, frequency ordering and growth at once.

1. **Jobs:** Home · Plan
2. **Areas:** Sales & menu · Labour · Stock & COGS · Cash & takings · Guests · Team
3. **Data** (collapsed, showing the To review count): To review · Sources · Conflicts and
   rules · Products and categories · Issued reports · Explorer · Saved views · Forecast
   diagnostics · Audit
4. Settings stays outside the groups.

**Ask Goldy's** opens as a right-hand panel on any page (⌘J). It knows the page, period and
Food/Bev/Both selection the user is looking at. The panel has an expand control that opens
the full-page view, used for long sessions and history.

All six areas stay in the sidebar even before they have data. An area with nothing to
show opens a page with a single not-yet-available or under-development state, which says
what it will show and what unlocks it.

**Growth rule:** a new domain becomes a new item under Areas. A new owner job is added to
Jobs only if it is frequent enough to rank there. A Reports item will be added to Jobs when
report history, corrections or scheduled delivery have a UI.

### Area contents and scope

| Area | Contents | Under development |
|---|---|---|
| Sales & menu | Sales, category mix, top sellers; deleted orders, sale items and products as record tabs | Specials (parma/steak night counts) |
| Labour | Labour %, wages and hours by department (FOH/BOH/Admin) and team, against the roster; days, team-days, shifts (owner only) and the roster ahead as record tabs | A comparison with labour targets |
| Stock & COGS | Wastage % against its limit, COGS % (Food, Bev or whole venue), invoice purchases (not COGS), wastage by reason and item, purchases by supplier, items that may run out; COGS by week, wastage records, invoices, suppliers, stocktakes, stock cover and recipes as record tabs | Stock variance by Food and Bev, once each counted item carries an expected quantity |
| Cash & takings | Takings variance and cash variance % from Lightspeed register closes, POS payments and tips, payments against sales rung; days, register closes and payments as record tabs | Cash to bank and card payouts, until a bank or processor source exists |
| Guests | Booked covers and bookings against last year, the no-show rate, review rating, booked covers by day, what reviews mention and their stars; days and reviews as record tabs | Functions and events pipeline; Marketing |
| Team | Staff happiness | Whole section. How happiness is captured is undecided. |

**Sales & menu** headlines are net sales, the Food (or Bev) share of sales, and deleted
orders, each against last year; net sales also against target.
- A target is compared only over whole, finished weeks. A month, a range that starts or ends
  mid-week, or a period still under way shows last year only, until targets are split by day.
- Category mix and top sellers come from items sold, which include GST, and say so. They
  aren't split by Food and Bev yet, so under Food or Bev they show every category.
- The chart shows at least eight weeks, ending with the period in view.
- The sale record sheet shows each item's recipe cost estimate (ex GST): the matched recipe,
  linked to its record sheet, quantity × cost per portion, when that cost was observed, and its
  status ("No recipe match", "Recipe cost needs refreshing"). A missing cost is missing, never
  zero. The sheet shows no gross profit or margin for the sale while receipt numbers can't
  prove which sale owns each item. If it becomes possible, it shows only when every item is
  costed; otherwise "N of M items costed" and no figure. Gross profit per recipe stays in
  Stock & COGS › Recipes; Sales & menu has no item-level GP.
- The Products record tab ranks every product sold in the period by revenue or by units, with
  name search and paging, from Lightspeed. **Export CSV** exports the full ranking. No result
  means no retained sales observations, not zero sales, and says so.

**Labour** headlines are Labour %, wages and hours worked. Wages are recorded Tanda wages,
before super.
- Labour % is wages ÷ net sales, including Admin. Until a labour target exists it shows
  "No target set", linking to Plan › Targets, and no other comparison.
- Hours worked are compared with the roster ("2 h over roster"). Over or under the roster
  is neither good nor bad, so the roster-to-worked bridge uses neutral colours.
- Under Food or Bev the three tiles keep their place and say "Labour isn't split by Food
  and Bev"; one line replaces the trend and breakdown and offers Both. The records stay,
  because they aren't split either.
- A day Tanda sent nothing for is never zero: the period's figures are marked partial and
  name the day, and that week has no wages or hours in the chart.
- The chart shows finished weeks only, at least eight, as Labour %, wages against roster,
  or hours against roster.
- Shifts awaiting approval in Tanda count towards wages and hours but may change. The tiles
  say how many, one line gives their hours and days, and it opens the Shifts tab filtered to them.
- The Shifts tab and the people in a day's sheet name staff, so only owners see them; others
  see "No access" there and the rest of the page as usual
  ([decision](../decisions/2026-12-22-named-staff-shifts.md)).

**Stock & COGS** headlines are wastage %, COGS % and invoice purchases.
- Wastage % is costed wastage ÷ net sales, against the limit set in Plan › Targets. A day
  with an uncosted wastage line or missing sales is left out and named, never counted as zero.
- COGS % is actual COGS ÷ net sales ex GST over the whole weeks inside the period
  ([decision](../decisions/2026-12-19-actual-weekly-cogs.md),
  [Food/Bev split](../decisions/2026-12-22-food-bev-cogs-by-gl-code.md)). Under Food or Bev it
  is that side's COGS over that side's sales; under Both it is Food plus Bev over all sales. A
  week without a usable stocktake, complete purchases or seven days of (split) sales is left
  out and named. Invoice purchases are labelled "Not COGS".
- The COGS record tab lists each week's opening stock, purchases ex GST, closing stock,
  COGS and COGS % for the scope. Under Both it adds Food and Bev COGS, CTB's Food P&L COGS
  with the difference, and the purchases left out for other GL accounts or no GL code. Each
  week without COGS says whether it is waiting for its count, had no stock count or can't
  close. While a period's week is waiting, the tile and table also show the latest counted
  week, named as such ([decision](../decisions/2026-12-22-cogs-waiting-weeks.md)).
- Only total wastage exists, so under Food or Bev the tiles say so and one line replaces the
  chart and drivers, as on Labour.
- A stocktake is complete when it has at least 80% of the usual line count and more than
  half the usual counted value, and its lines add up to CTB's total within 2%
  ([decision](../decisions/2026-12-23-short-stocktakes.md)). Only complete counts are compared, item by item, matched by
  stock item and unit; a count in a different unit is listed, not compared.
- The Suppliers record tab lists each supplier's invoice purchases, its WET (or "WET
  applicability unknown") and its invoice count. Opening a supplier filters the Invoices tab;
  an invoice's sheet shows its lines.
- Invoices needing a check and recipes overdue for costing are counted in the out-of-target
  line, which links to their record tab, until Data › To review exists.

**Cash & takings** headlines are takings variance, cash variance %, POS payments and
payments against sales.
- Takings variance is counted − recorded takings, summed over Lightspeed's register closes.
  Counted takings are what staff enter at close; nothing else confirms them until a bank
  source exists, so the tile says "Counted at close in Lightspeed".
- A close is dated by when the register closed, so one after midnight falls on the next day.
  A day with payments but no close makes the variance partial and is named.
- Cash variance % is variance ÷ recorded takings, to two decimals. No cash-variance band is
  set yet, so it shows "No target set", linking to Plan › Targets.
- Payments against sales keeps the old settlement rule: POS payments − sales rung, both incl.
  GST, compared in cents. Deleted orders are counted, not added. Payment rows Lightspeed sent
  that couldn't be matched to a sale make payments partial on that day.
- Takings aren't split by Food and Bev, so under Food or Bev the tiles say so and one line
  replaces the chart and breakdowns, as on Labour and Stock.
- FOH and BOH percentages come from the labour report; Admin's is what is left of
  Labour %. Teams keep their Tanda names without the leading number.
- Rostered ahead lists the next 14 days of the published roster.

**Guests** headlines are booked covers, bookings, the no-show rate and the review rating.
- Booked covers and bookings come from OpenTable and are compared with the same weekdays last
  year. No guest target exists, so booked covers say "No target set", linking to Plan › Targets.
- A day OpenTable sent nothing for is never zero: the figures are marked partial and name the
  day, and that week has no figure in the chart. A day OpenTable confirmed as empty counts as
  no bookings.
- No-shows, walk-ins and seated covers exist only once OpenTable's outcomes for the day are
  captured. Until then the day is partial and named, and the no-show rate leaves it out.
- The review rating is the average of the stars given, from OpenTable reviews dated by when they
  were written. Reviews are owner-only; anyone else sees them as denied.
- Would-recommend % shows beside the review rating. What reviewers say has a Trend view:
  weekly average rating and would-recommend %, at least eight weeks.
- The Reviews record tab filters by theme, star rating, sentiment and text search. There is
  no sentiment trend (Mentions already counts negatives) and no source comparison or source
  filter while OpenTable is the only review source.
- Guests aren't split by Food and Bev, so under Food or Bev the tiles say so and one line
  replaces the chart and drivers, as on Labour, Stock and Cash.

Out of scope for now: opex vs budget (P&L lines), anything Asana-related, and a Reports page
(issued reports are under Data until then).

## Old app route map

Where each route in `frontend/app/(app)/` goes in this app. Only the owner and GM sign in
to the old app, so every route is theirs. Retired routes are recorded in
[the route-map decision](../decisions/2026-12-16-old-app-route-map.md). No route stays in
the old app.

| Old route | Goes to |
|---|---|
| `/dashboard` | Home. Its stat cards become Areas at a glance; top sellers go to Sales & menu; source delivery goes to Data › Sources. |
| `/weekly-report` | Week and range: the period switcher. Download: Home and every page's Download, a plain export. Targets: Plan › Targets. Week and day tables: the metric analysis pages. Prepare issue, issue, corrections and the issued-report archive: Data › Issued reports. |
| `/forecasting` | Plan › Forecast; model, backtest and runs go to Data › Forecast diagnostics. |
| `/my-work` | Data › To review: every open exception in one queue, each row opening where it is fixed. Headline exceptions also show in Home's Needs you. |
| `/ask-goldys` | The Ask Goldy's panel and its full page. |
| `/conversations` | The Ask Goldy's full page, as its history. |
| `/sales` | Sales & menu. |
| `/sales-detail` | Sales & menu record tabs (deleted orders, sale items) with a sale record sheet. Payments are in Cash & takings › Payments; opening one opens its sale. |
| `/reservations` | Guests. |
| `/reviews` | Guests. |
| `/staff` | Labour. |
| `/kitchen` | Stock & COGS. |
| `/stocktakes` | Stock & COGS › Stocktakes, with a record sheet. |
| `/wastage` | Stock & COGS › Wastage. |
| `/invoices`, `/invoices/[invoiceNumber]`, `/invoices/id/[invoiceId]` | Stock & COGS › Invoices, with an invoice record sheet. Old invoice links redirect to it. |
| `/stock-cover` | Stock & COGS › Stock cover, plus a "may run out" line in Home's Rest of the week. |
| `/recipes`, `/recipes/[recipeId]` | Stock & COGS › Recipes, with a recipe record sheet. Costing-overdue and unmatched-price counts feed Data › To review. |
| `/reconciliation` | Data › Conflicts and rules. |
| `/resolution-rules` | Data › Conflicts and rules. |
| `/data-health`, `/logs` | Data › Sources. |
| `/data` | Data › Explorer. |
| `/products` | Data › Products and categories: the category list, the Food/Bev reporting mappings and their review queue. Clusters, Pipeline, Suggestions and the classification charts are retired. |
| `/dashboards` | Data › Saved views. |
| `/settings` | Settings (venue settings; the demo toggle goes, as demo mode is a server setting). |
| `/settings/users` | Settings › Users. |
| `/change-password` | The account menu; also forced at first sign-in. |
| `/entity-map`, `/flow-lab` | Retired. |
| `/design`, `/design/example` | Retired; `/components` replaces them. |

## Click budgets

These are binding, counted from Home. Any design that exceeds a budget must justify it in
this document. A budget counts the clicks from Home to the screen or sheet where the job is
done, including expanding a collapsed group; the final action itself (Save, Resolve,
Download) is not counted, except where the button is the destination.

| Job | Clicks |
|---|---|
| This week: am I on track? | 0 |
| Last week's closed result | 0 |
| Download the report for the period in view | 1 |
| Download last week's closed report | 1 (from Home's Last week block) |
| Why is a headline off? (that metric's analysis page) | 1 |
| Switch Food / Bev / Both, or the period | 1 |
| Ask Goldy's about what I'm looking at | 1 |
| Any area page | 1 |
| Look at a single record (shift, invoice, booking) | 2 |
| Adjust a target or budget | 2 |
| Run a what-if scenario | 2 |
| Compare saved scenarios | 2 |
| Fix a data conflict | 2–3 via Data; 1 from Needs you when the conflict changes a headline |

## Navigation behaviour

- **A headline figure opens a full analysis page** for that metric: trend vs target, the
  Food/Bev split, drivers and a weekly table. It has its own URL so it can be shared.
  - Until metric analysis pages are built, Home's headlines open their area page, whose
    template already shows the trend vs target, drivers and weekly rows: Net sales →
    Sales & menu, Labour % → Labour, Prime cost % → Stock & COGS. Prime cost % covers
    labour and COGS, so its area page shows only the COGS half (agreed with the owner
    2026-12-16).
- **A single record opens in a right-hand sheet**, so the user does not lose their place.
  Its state is kept in the URL.
- **Period, Food/Bev/Both and open sheets live in the URL** on every page.

## Templates

Each template is **one named layout component with fixed slots**. To change a template,
change that component and the section below; pages do not encode the layout themselves.
The owner or GM may ask for any of these to change. Record the change and its reason here.

Every slot loads on its own: the page header and each slot's skeleton arrive first, and each
slot fills in when its data is ready, so a slow figure never holds up the rest of the page.
A slot that fails to render shows its own error with **Try again**. Out of target takes no
space until there is something to show. See [the streaming decision](../decisions/2026-12-18-owner-view-streaming.md).

### Home briefing

Default period: **this week to date.** Blocks in order, with size decreasing down the page:

| # | Slot | Contents | Why here |
|---|---|---|---|
| 1 | Header | Period switcher, Food/Bev/Both toggle, and the page's one primary action: **Download report** for the period in view | Controls before content |
| 2 | Verdict | The three headline metrics, like-for-like vs target, then last year, with partial indications and notes where needed. These are the largest elements on the page. | "Am I OK?" is the first question |
| 3 | Last week, closed | One compact row: the same three metrics, final, vs target, with its own **Download** for last week. Hidden when the period in view is last week, since the verdict already shows it. The header's period, label and Download apply to the verdict only, so this block must read as separate from it. | The weekly review with zero clicks; the old app's main action was downloading last week |
| 4 | Needs you | Only items out of target or out of band (stock variance, cash variance, wastage, labour over budget, data conflicts that change a headline). Each item has **Open** (the area page, filtered to the problem). Notes are deferred: nothing stores them, and no one reads a report but the owner yet. When empty: one line, "Nothing needs you". At most five items; beyond that, "and N more" expands the list in place, with the expanded state in the URL. | The daily glance ("is anything on fire?") is answered beside the verdict; exceptions, not a standing workload |
| 5 | What moved | One variance bridge: what explains the gap between target to date and actual, by Food vs Bev and then by day (each day against its share of the target). Covers and spend per head show as not yet available until a count of guests served exists; booked covers are not used. | "Why?" comes straight after "how" |
| 6 | Rest of the week | Booked covers for the remaining days vs last year, and rostered labour cost as a share of forecast sales vs the Labour % target. Until the forecast is validated and labour targets exist, the labour half is not yet available and says what unlocks it. When top items may run out before the next delivery, one line says so and links to Stock & COGS › Stock cover. A **Forecast by day** link opens Plan › Forecast's next 14 days; Home shows no forecast figures until the forecast is validated. | What the owner can still change |
| 7 | Areas at a glance | One compact row per area for the period in view: one key figure, an in/out-of-target status, and a link. The figure is not a headline already in the verdict: Sales & menu shows the Food/Bev mix vs last year; Labour, Labour % by department, with no comparison until labour targets exist; Stock & COGS, wastage % vs its band; Cash & takings, takings variance from Lightspeed's register closes; Guests, booked covers vs last year. Team is under development and says so. | Everything else, one click away |

Blocks 1–3, plus Needs you's heading and its first three items (or "Nothing needs you"),
must fit in the first screen at 1440×900. This caps the verdict's height: trend charts
belong on the metric's analysis page, not in the verdict.

### Area page

| # | Slot | Contents |
|---|---|---|
| 1 | Header | Area name, period switcher, Food/Bev/Both toggle (where it applies), **Download report** for the period in view, at most one primary action |
| 2 | Area verdict | 1–3 headline figures vs target, or vs band |
| 3 | Main chart | The trend of the first headline figure against its comparison: a target line, or a band drawn as a shaded range, plus last year where it exists. Points are weeks, or stocktakes (spaced by date) where the figure only exists per count. |
| 4 | Drivers | What explains the gap: a small bridge or breakdown |
| 5 | Out of target / out of band | Only when there is something |
| 6 | Detail tables | Tabbed record tables. The first tab is always weekly or daily rows; further tabs hold the area's record kinds (e.g. Invoices, Stocktakes, Wastage). A tab with exceptions shows their count. Clicking a row opens its record sheet. The chosen tab is in the URL. |
| 7 | About these figures | Collapsed by default, and absent when there is nothing to say. Every backend notice for the page, gathered from all its sections: first **Data gaps** (one line per gap, naming every metric it affects), then how the figures are measured, grouped by section. Notices never sit under the figures or inside cards. |

### Plan

Tabs: **Targets · Scenarios · Forecast.** Plan opens on Targets, its most frequent job.

**Targets** is a year-grid:
- Rows are metrics; columns are the 52 weeks of the financial year, grouped by month.
- Each target kind has its own cell editor.
- Editing a cell changes that week only; the weeks after it keep their values. Changing
  a range is what **Fill from rule** is for.
- **Fill from rule** fills a range, e.g. "last year +20%" or "step $100k → $135k by
  December", and the user then overrides individual cells.
- Every change keeps a note and history.

Target kinds:
1. **Amount per period:** weekly $ sales targets.
2. **Percent of sales:** labour by department, COGS %, prime cost %. These become dollar
   budgets as sales move.
3. **Acceptable band:** min–max for stock variance, cash variance and wastage. The verdict
   is in or out of band, not over or under.
4. **Budget line with a note:** an amount with its rationale.

Target values themselves stay open per metric. Weekly food, bev and total sales targets are
already stored in `weekly_report_target`, seeded from the 2025/26 KPI workbook. The grid
edits that store and extends it for the other kinds.

**Scenarios** change inputs and show the effect on sales, Labour % and Prime cost %,
weekly and for the year, against target.
- v1 levers:
  1. Price change: % or $ per item or category, with an optional volume drop-off.
  2. Covers / traffic change: ± % on given days.
  3. Spend per head change.
  4. Labour change: hours per department per day, or a rate change.
  5. Add or remove a trading session, e.g. a new trivia night with its covers, spend and
     staff hours.
- Each scenario shows its assumptions beside its result.
- Scenarios can be saved and compared side by side.
- Until then, a scenario applies its levers to the latest forecast, week by week, for the
  weeks the forecast covers. Its levers live in the URL, so a link reopens it.
  - Price and traffic changes and a new session work now. Spend per head, labour, Labour %,
    Prime cost %, the year total and save-and-compare are not yet available, each saying
    what unlocks it.

**Forecast** shows the forecast for the remaining weeks of the financial year against
target, with its uncertainty band. Model diagnostics (model, backtest, runs) live under Data.
- The weekly view starts next week; this week is judged on Home.
- **Next 14 days** is a daily view from today: each day's median and P10–P90 range, Food and
  Bev, booked covers so far against expected final covers, and its drivers (public or school
  holiday, uni in session, weather). Home's Rest of the week links to it.
- The page shows the newest forecast that reaches the end of next week, so a shorter run made
  elsewhere doesn't blank it. The forecast normally reaches 90 days. Later weeks show their
  target only, and the rest-of-year total is not yet available.
- A week the forecast only partly covers lists its forecast days in the table, marked "n of 7
  days", with no comparison to target. It stays out of the chart and the headline tiles.
- Data gaps and model notes sit in a collapsed "About this forecast" card at the bottom. Per-day
  source conflicts aren't shown there; they belong to Data › reconciliation.
- The uncertainty band is shown for net sales only. Food and Bev have no band.

## Reports and downloads

Settled in [the issued-report decision](../decisions/2026-12-18-issued-report-contract.md).

- **Download report** exports the weekly report for the period in view, from Home and from
  every area page. It is a plain live export: not issued, not retained, and it leaves no
  draft behind.
  - On an unfinished week, the file's title row says **"Week to date"**; days still to come
    are blank, never zero. Inside the app that is implied by the view.
  - A month or range downloads the whole weeks that overlap it, up to 13: a summary sheet
    plus one sheet per week. The file names the weeks it covers.
- **Issuing** is a separate, deliberate act by the owner in Data › Issued reports: review the
  frozen report, then issue it. Only finished weeks can be issued. A correction is a new,
  linked issue with a reason; the original is kept.
  - The frozen and issued report views show every figure in the report with its unit, value,
    status and source notes, including wastage reasons and stock counts, headed by how many
    figures have no value. This is the only in-app view of the full figure catalogue.
- There is no Reports page for now. It returns when report history, corrections or
  scheduled delivery are frequent enough to rank as a job.

## Build order

1. App shell: navigation, header, period switcher, Food/Bev/Both toggle, and the Ask
   Goldy's panel with its expand control.
2. Home, all seven blocks, with not-yet-available and under-development states.
3. Plan → Targets, because the verdict needs targets to judge against.
4. Sales & menu, the first area page and proof of the area template. Sales is the only
   fully validated domain.
5. The remaining areas: Labour, Stock & COGS, Cash & takings, Guests, Team.
6. Plan → Scenarios.

Success measures:
- every job meets its click budget;
- each page's first screen answers its question at 1440×900 without scrolling.
