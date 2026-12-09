# UI Direction

**Status:** Approved and implemented (merged to `main` from `feature/ui-direction`, October 2026).
**Mockups:** [`ui-direction-mockups.html`](ui-direction-mockups.html). Open it in a
browser. It holds the four annotated screen mockups and the full heuristic audit.
**Scope:** Visual and interaction decisions only. This doc replaces §1's "shadcn
unmodified" principle and §5's tokens in [`design-system.md`](design-system.md).
Everything else in that doc still applies.

The goal is a warmer, more legible UI on the same shadcn/ui primitives, with
each change tied to one of Nielsen's ten usability heuristics (H1–H10).
References: Klaviyo (inset panel, big-number tiles, soft status tags), Apollo
(ink plus one bright accent, ⌘K), HoneyBook (flow canvas, tinted icon tiles).

## Six global moves

1. **Inset content panel.** The sidebar sits on a warm grey canvas
   (`--sidebar-background`) and each page sits in a raised white panel. Use
   `<Sidebar variant="inset">` and `<SidebarInset>`.
2. **Ink plus one gold.** `--primary` is near-black, used for the active nav
   item and most buttons. `--brand` (Goldy's gold, `Button variant="brand"`)
   is for **one** action per screen, the one that matters most.
3. **Soft status pills.** `Badge` variants `success`, `conflict`, `missing`,
   `info`, `failed`, `neutral` and `brand` use a tinted background with
   coloured text. Conflicts are orange (`--status-conflict`) so they never
   read as the gold brand colour.
4. **Source identity tiles.** `SourceTile` / `SourceLabel`
   (`components/sources/source-tile.tsx`) give each source one monogram and
   colour everywhere: Lightspeed (violet), Cooking the Books (teal),
   OpenTable (magenta), Deputy (blue). These colours mean identity only and
   are never used for state.
5. **Type.** Geist and Geist Mono via the `geist` package. Page titles are
   `text-2xl font-semibold tracking-tight`, KPI values are 27px, and every
   figure uses `tabular-nums`. Use `lib/format.ts` for en-AU currency and
   dates.
6. **Panels instead of page swaps.** Detail opens in a right-hand `Sheet`
   whose state lives in the URL, so Back and Esc close it and the link can
   be shared.

## Tokens

The source of truth is `frontend/app/globals.css`. Notable additions:

| Token | Use |
|---|---|
| `--brand` | Goldy's gold, the single primary action per screen |
| `--status-conflict` / `-soft` | An expected, resolvable disagreement. Replaces `--status-warning` |
| `--status-missing` / `-soft` | "No data from X" |
| `--status-success` / `-soft` | Resolved, healthy, verified |
| `--status-info` / `-soft` | Resolved by rule or manual decision, running |
| `--destructive` / `-soft` | Genuine system failures only, never conflicts |
| `--source-*` / `-soft` | Source identity tiles and chart series |

`--radius` is `0.75rem`. Light mode only during Phase 1.

**Charts:** green (`--chart-1`) is good or healthy and red (`--chart-2`) is
bad or failed. Sparklines, trend lines and "clean" bars are green, and
"failed" series are red. Never use ink-black series. Additional series fall
back to the source hues.

## Responsive rules

Nothing should wrap onto an awkward second line or overflow. When something
doesn't fit, collapse it:

- **Sidebar:** 14rem wide and collapsible to icons via the header button,
  the edge rail or ⌘B. The state is remembered in the `sidebar_state`
  cookie. It auto-collapses below 1024px and re-expands on widening if it
  was auto-collapsed. Below 768px it becomes the shadcn mobile sheet.
- **Header:** the breadcrumb drops the section crumb below `md` and
  truncates the page name. The collection chip shows "3/4 runs completed" below `xl`
  and the full sentence at `xl`, with the full text in its tooltip. Ask
  Goldy's links to `/ask-goldys` and is icon-only below `lg`.
- **Tables:** headers and cells never wrap. Use `DataTable` for record lists,
  or a shared specialised presentation component for report matrices. Their
  internal `Table` primitive keeps wide tables scrolling inside the container.
  Keep cell metadata inline; put long descriptions and source detail outside the
  row or in an accessible popover.
  Do not override the global no-wrap rule or insert forced line breaks in cells.
- **Lists:** reconciliation rows put the source values on their own line
  below `lg` instead of wrapping inside a cell. Status pills stay short
  ("Missing data"), and the detail goes in the tooltip.
- **Banners:** the demo banner shortens to "Demo data" below `sm`.
- Text that can't shrink uses `whitespace-nowrap` plus `truncate` and a
  `title`, never a forced line break.

## Shared building blocks

Use these before writing new markup. Follow the
[component-first workflow](../../DESIGN.md#component-first-implementation): extend
an existing component or create the missing shared control on first use. Pages
compose these components; they do not assemble the underlying primitives.

**Styling rules.** Colours, radii, shadows and type steps come from tokens:
`globals.css` variables and the Tailwind theme (`text-2xs`, `text-ui`,
`text-nav`, `text-kpi`, `shadow-panel`, `shadow-sheet`). Don't use arbitrary
values like `text-[13px]` or raw palette colours like `amber-700`.

| Need | Use |
|---|---|
| Formatting numbers, money, dates | `lib/format.ts`: `formatCurrency`, `formatNumber`, `formatPercent`, `formatHours`, `formatDay`, `formatDateTime`, `formatRecentTime`, `formatAgo`, `humanizeKey`, `toNumber`. Missing values render "—", never 0 |
| Naming or colouring a source | `lib/sources.ts` (`sourceIdentity`), rendered with `SourceTile` / `SourceLabel` |
| Page title row | `components/layout/page-header.tsx` (`title`, `description`, `status`, `actions`) |
| Titled block within a page | `components/layout/section.tsx` (`card` for charts and graphs) |
| Any card surface | `components/ui/card.tsx` (`Card`: flat, `rounded-xl`) |
| Where am I | Header `Breadcrumb` from `lib/nav.ts` (sidebar, breadcrumb and ⌘K share one nav model) |
| Is data current | `FreshnessChip` in the header, plus sidebar count and failure dot (`ShellStatusProvider`) |
| Jump anywhere | ⌘K `CommandPaletteProvider`. Ask Goldy's moved to ⌘J |
| A single figure | `components/data-display/stat-card.tsx` (`StatCard` with optional `delta`, `spark`, `help`, `footer`) |
| Status | `Badge` soft variants; `StatusDot` for dense chrome; `IconTile` (tones match the statuses) behind icons |
| Owner-only surfaces | `components/states/owner-only.tsx` (`OwnerOnlyTile`) |
| Empty, loading, failed, not permitted | `EmptyState`, `LoadingState`, `ErrorState` (whole screen), `InlineError` (one section), `PermissionDenied`, `AwaitingData` |
| Feedback | `useToast()`, backed by Sonner (`components/feedback/toast.tsx`) |
| Sub-views and filters | `Tabs` (segmented) and `ToggleGroup` (`attached` for a joined control), never hand-rolled buttons |
| Choosing between options with detail | `RadioCard` in `components/ui/radio-group.tsx` |
| Dropdown selection | Reuse a matching feature control; otherwise create a shared labelled selector built on `components/ui/select.tsx`. Pages pass options/value/actions instead of composing trigger/content/items |
| Dates and reporting ranges | `components/ui/date-picker.tsx` and `components/ui/time-range-selector.tsx`; extend the matching control for required behaviour |
| Keyboard hints | `components/ui/kbd.tsx` (`Kbd`) |
| Irreversible actions | Confirm in a `Dialog` that names the consequence |
| Lists of records | `components/data-table/data-table.tsx` (TanStack) with the column factories in `components/data-table/columns.tsx`: `dateColumn`, `sourceColumn`, `currencyColumn`, `numberColumn`, `traceColumn` |
| Charts | `components/widgets/chart-style.ts`: `SERIES_COLORS` / `STATUS_SERIES_COLORS`, `AXIS_TICK`, `CHART_TOOLTIP_PROPS`, `compactAxis`, `formatXTick` |
| Lineage and flow | `components/flow/FlowCanvas`. Node tones reuse the status tokens (`warn` is `--status-conflict`) |

## Heuristic rules of thumb

- **H1:** The header shows collection activity, separately from result-specific evidence age and coverage, and the open-decision count without
  a visit to Data health. Async buttons show a pending state.
- **H2:** Use venue language and Australian spelling ("Labour", "Overview",
  "Custom dashboards"). Colour deltas by meaning.
- **H3:** Detail views are URL state. Overrides and other writes give a
  toast. Undo is offered only where the backend can reverse the write (see
  below).
- **H4:** Use one component per pattern and sentence case everywhere.
- **H5:** Overrides need a reason. The button names its effect ("Use
  Lightspeed value"). Tiles built on disputed days say so. Rule deletion is
  confirmed.
- **H6:** Source tiles appear everywhere. The sheet shows whether a
  resolution rule applies. The gap (Δ) between sources is shown in the list.
- **H7:** ⌘K, J/K/Enter/Esc in the reconciliation queue, and filters in the
  URL.
- **H8:** Placeholders (Kitchen, Recipes) sit in a collapsed "Coming soon"
  group. Change history is behind a button. Fields that agree are collapsed.
- **H9:** Failures state the cause, what is affected and the next step, with
  the action next to them.
- **H10:** Metric definitions are a hover away, and Ask Goldy's is in the
  header and ⌘K.

## Ask Goldy's

Ask Goldy's lives at `/ask-goldys`, reached from the sidebar, header, command
palette or ⌘J. The page uses a viewport-height conversation with a centred
`max-w-3xl` reading column and bottom composer, built from shadcn controls and
MessageScroller. User messages use muted bubbles; answers and their evidence
stay on the page surface. Enter sends; Shift+Enter inserts a newline.

The Pi feature flags still choose the workspace or legacy chat. Pi investigations
remain URL-selected with `?investigation=<id>`, with saved investigations behind
a Collapsible and New chat starting a fresh question. Leaving the page never
stops server work. Legacy transcripts remain under Conversations. Owner-only
access and visible denied, missing-data and uncertain-delivery states remain.
The composer uses one round send/stop control: empty while working shows Stop;
typing a follow-up restores Send. Empty Enter never stops work. Waiting and running
states use staggered dots with reduced-motion support. Recorded providers have local
brand marks and model labels; unknown historical providers remain explicitly unknown.
Attachments open from the composer’s plus control; disabled environments and first-question limits are explicit. Upload feedback survives closing and reopening the popover. Saved native Pi totals and estimated context usage appear below the composer; old or unknown accounting remains unavailable, including context usage after compaction until another response.
Investigation history shows the saved question, date and state. Owner-authorised
archive recovery is read-only and offers a new-chat action; files and model-context
reuse keep their existing access checks.

Answers use a shared CommonMark/GFM renderer with fixed typography, scrollable tables
and code blocks. Raw HTML and remote images are inert; clickable public citations
retain the public HTTPS citation policy (no local/IP destinations, credentials or nonstandard ports). Long responses show a bounded
plain-text preview with a keyboard-accessible “Read full answer” disclosure; expansion
retains the complete response. Intermediate updates and reporting evidence sit under
“Investigation activity” for each user exchange. Explicit supporting charts from metric analysis appear directly below the answer;
multiple charts can accompany an answer when units differ. Without these, the latest
legacy line/bar chart remains visible. Earlier exploratory results stay in activity.
Multi-series line charts show a persistent date/series legend and expandable data table. Reporting qualifications, missing
periods and trust indicators sit in a separate, initially collapsed “Data notes”
disclosure per exchange, including full provenance. Dashboard save actions remain visible
when a dashboard is explicitly requested; a graph request uses reporting charts in chat.
The worker leads with a brief conclusion including material limitations; disclosure
also bounds older or unexpectedly verbose responses without relying on that prompt.

## Not yet done (needs backend or a decision)

- **Undo on overrides.** There is no endpoint to remove or supersede an
  override from the UI. When one exists, the save toast should take an
  `action: { label: "Undo" }` that writes a superseding override, which keeps
  bitemporal history intact.
- **30-day ingestion strip per source** on Data health. It needs per-source
  run history from the API. Don't fabricate it.
- **Resolution rules as a flow canvas** (mockup 4). This is a layout idea
  only, gated on the PRD's open entity-matching question.
- **Global period picker** ("Last 7 days vs prior"). It needs reporting
  endpoints that take a period.

The Settings switch “Show incomplete data” defaults off and persists in browser
storage. Affected incomplete results and expanded explanations sit behind a named
issue control; hover or focus gives a summary, and activation opens URL-backed
Sheet evidence with reporting scope and available recovery actions. Complete
observations and unrelated tax/identity/filter warnings stay visible. Permission
denial keeps its own explicit state. Enabling the preference shows qualified
incomplete observations inline as well. Home labels booking-size attendance as a proxy and
invoice purchases separately from consumed cost. A zero reconciliation count does
not establish verified or complete evidence.

Ask Goldy's considers a visual for every answer and selects among the shadcn/Recharts
line, area, bar, pie (including doughnut), radar and radial families. It keeps prose-only,
single-value and unavailable answers uncharted. Charts use the shared card, colour,
formatting and disclosure patterns; marks are deterministic, legends persist and exact
values remain available in “View chart data”. Missing points are gaps, not zero. Radial
scales explicitly describe their observed maximum rather than implying progress to a target.


Invoice mismatches use the shared `InvoiceMismatches` component on Invoices and
Kitchen: counts by check type and a searchable, sortable, paginated `DataTable`.
The collection covers all currently open checks across all dates and suppliers;
invoice-list filters do not narrow it. PDF-only lines remain visible here and in
invoice detail, but do not create Needs attention entries. Absence of open checks
is not proof of complete coverage. Loading, unavailable and denied states remain
explicit through `QueryRegion`.
