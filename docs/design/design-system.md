# Frontend Design System

**Status:** Living reference. Principles and the screen inventory below describe
the shipped frontend. Visual tokens and global styling are defined in
[`ui-direction.md`](ui-direction.md), which overrides §1's original "shadcn
unmodified" rule and §5's tokens.

**Non-normative for architecture** — this doc governs visual/interaction
decisions only. It never overrides `system-context.md` or `prd.md`; where a
screen's data shape is still unresolved (see "Blocked screens" below), this
doc describes layout intent only, not final field lists.

---

## 1. Design principles

- **Goldy's components built on shadcn/ui.** Screens compose the product
  components; shadcn/Radix primitives provide their implementation foundations.
  Follow the [component-first workflow](../../DESIGN.md#component-first-implementation).
  Global styling (inset panel, ink plus one gold accent,
  soft status pills, source identity tiles, Geist type) and component
  choices follow [`ui-direction.md`](ui-direction.md), which
  supersedes the earlier "shadcn unmodified" rule.
- **Minimize cognitive load over raw data density.** The default failure
  mode for a reconciliation/reporting tool is dumping every field into a
  giant table and letting the user hunt for what matters. Don't build that.
  Default views summarize and highlight; full detail is a drill-in, not the
  landing state. See §6 for how this applies to the reconciliation screen
  specifically — it's the screen most at risk of becoming an ugly
  spreadsheet if built naively.
- **Calm and trustworthy, not flashy.** This tool surfaces discrepancies in
  money and labor data — closer to a banking/reconciliation dashboard than
  a marketing product.
- **No brand constraint.** Goldy's has no existing brand system this needs
  to reflect.
- **Desktop/laptop first.** Primary usage is managers/owners in the office
  doing reporting and reconciliation work at a desk. A reasonably
  responsive layout is enough; not designing mobile-first.
- **Light mode only, for now.** The shadcn scaffold's dormant `.dark` block
  in `globals.css` stays in place but unused until there's a real reason
  (e.g. a kitchen/bar display use case) to activate and maintain it.
- **Never hide absence or conflict.** Directly reflects PRD Requirement 5 /
  the edge-case user stories: "no data from source X" and field-level
  disagreement must be visually first-class, never collapsed into a merged
  or blank-looking value — this is in tension with "minimize density," and
  §6 is how both are satisfied at once (surface the conflict prominently,
  hide the agreement).

## 2. Users & context

- **Owner** — full visibility (BOH + FOH + wage data), desktop,
  reporting-focused sessions.
- **BOH / FOH managers** — department-scoped visibility, desktop, mix of
  daily-glance and deeper reconciliation work.
- **Admin/ops staff** — connector status, manual data entry, desktop.

All roles share the same device context, so there's no need for
role-specific responsive breakpoints — only permission-based content
differences (see `PermissionService` in the backend).

## 3. Screen inventory

Tied directly to PRD requirements so design work stays scoped to what's
actually being built:

| Screen | PRD ref | Notes |
|---|---|---|
| Dashboard / business KPI overview | Goals 1–2, Success Metrics | Trust-first: a live "Needs a decision" band above a five-tile business KPI grid. Business areas render as `AwaitingData` placeholders until reporting endpoints land; no ingestion/connector diagnostics on this screen |
| Sales | Goals 1–2 | Daily sales trend + daily totals data table; each row has a "Trace" action opening the provenance graph. Vs-prior-period and product mix not yet built |
| Staff & Labor | Requirement 3 | 30-day hours (scheduled, actual, variance, per cover) for all roles; labor cost and FOH/BOH % Owner-only (fails closed). `AwaitingData` when nothing resolved |
| Reservations | Goals 1–2 | Today's summary stats + 30-day daily covers data table with a source-disagreement badge and "Trace" |
| Kitchen | — | 30-day purchases, wastage, food cost % + unit-cost-per-measure and spend-by-supplier data tables (from enriched invoices) |
| Recipes | — | Searchable catalogue with an expandable React Flow folder tree; recipe diagrams link direct ingredients and sub-recipes alongside yield, method, source costing, dietary selections and expandable evidence. CTB estimates stay separate from POS observations |
| Reconciliation view | Requirement 5 | Exception-first summary + drill-in comparison. See §6 |
| Data health / ingestion health | Requirement 6 | Connector status, ingestion completeness, run activity, and the pipeline node graph (§6); failure states visually distinct from "no new data" |
| Permission-denied state | Requirement 3 | Explicit "not permitted" — never a silently filtered or partial-looking view |
| Role/permission admin (future) | Requirement 3 | Not scheduled yet; deferred design |
| Resolution rules | Requirement 8 (Phase 2) | Source-priority rules per field, with audit history; changes trigger recompute |
| Data explorer | Requirement 6 | Raw / canonical / resolved browsing with server-side paging; raw payload detail; relational query builder with shared shadcn controls and result table |
| Entity map | — | Conceptual 3D map of the documented business entities and their principal relationships; dark canvas with hairline links, search, focus card and a plain entity index for keyboard and mobile use. Not physical schema or live data |
| Logs | Requirement 6 | Ingestion run and failure log viewer |
| Ask Goldy's / Conversations | Requirement 9 (Phase 2) | Chat over the fixed reporting-tool set; answers render through the shared widget registry; threads persist |
| Custom dashboards | Requirement 9 (Phase 2) | Saved widget documents (query config only, re-rendered live), templates, sharing, revisions |
| Smart Exporter | Requirement 10 (Phase 2) | Not built — reuses the widget/tool infrastructure when it lands |

### Blocked screens

The **reconciliation view's** exact field layout can't be fully finalized
until the PRD's two open questions resolve:
- Entity-matching strategy (what identifies "the same event" across
  sources) — affects how records are grouped for comparison.
- Field-to-role permission mapping — affects which fields render per role.

Design the reconciliation view's *pattern* (§6) now; don't hard-code a
final field list against a guess.

## 4. Navigation & layout shell

The shell is built from shadcn's `sidebar-07` block (inset variant, per
`ui-direction.md`). Navigation is defined in `frontend/lib/nav.ts`: a
**Business** group (Overview, Sales, Staff & labour, Reservations, Kitchen,
Custom dashboards, Conversations), a **Data** group (Reconciliation,
Resolution rules, Data health, Data explorer, Logs), a **Coming soon** group
(Recipes), and **Settings** in the footer. A ⌘K command palette searches the
same nav items. Diagnostics live under Data health,
never on the Dashboard.

Goldy's is a single venue and workspace. Do not carry over multi-workspace,
"Add team," billing, or upgrade behavior from demo blocks. User identity comes
from the backend-owned session (`GET /api/me`), and any avatar fallback derives
from the current staff profile rather than placeholder data.

Never present fixture data as operational data: demo mode is always labelled
with the "Demo data" banner, and screens without a backing endpoint render an
`AwaitingData` state instead of invented figures.
The repository remains Bun-only and uses the committed ESLint configuration.

## 5. Visual tokens

Tokens are defined in `frontend/app/globals.css` and documented in
[`ui-direction.md`](ui-direction.md#tokens). The semantic rules
from earlier drafts still hold:

- `--status-conflict` (formerly `--status-warning`) marks a field-level
  conflict that needs a decision.
- `--status-missing` marks "no data from source X".
- `--status-success` marks resolved or matching values.
- `--destructive` is reserved for genuine system failures (a crashed
  connector), never conflicts. A conflict is an expected, resolvable state.
- Source colours (`--source-*`) encode identity only, never state.

## 6. Core interaction patterns

- **Reconciliation view — exception-first, not a spreadsheet.** The
  default screen for a given entity (e.g. a shift, a sale) shows only the
  fields where sources actually disagree or one source is missing data —
  using shadcn's `Card`/`Badge` components, not a dense multi-column table.
  Fields where all sources agree are collapsed out of the default view
  entirely (agreement is not interesting; don't make the user scan past
  it). A "view all fields" affordance opens the full per-source comparison
  (one row per field, one column per source) as a drill-in — that's where
  the detailed table lives, not the landing state. A missing source shows
  an explicit "No data from [source]" badge (`--status-missing`), never a
  blank cell. Once a manual override is set, that exception resolves to a
  `--status-success` badge with a visible "overridden" indicator, and drops
  out of the default exceptions list on next view (still auditable via the
  drill-in).
- **Dashboard — stat cards over tables.** KPIs (ingestion completeness,
  conflict count, etc.) render as a small set of stat cards/tiles, not a
  results table. Use tables only where the user is actually scanning a
  list of records to act on one (e.g. a list of open exceptions to
  triage), not as a default way to present summary numbers.
- **Permission-denied:** a full, explicit state (e.g. a lock icon +
  message naming what's restricted), never a greyed-out or
  partially-rendered version of the real content.
- **Connector failure vs. no new data:** visually distinguishable at a
  glance — failure gets `--destructive` treatment (a system fault), "no
  new data since last check" gets neutral/muted treatment (an expected
  state, not an error).
- **AwaitingData (forward-looking placeholder):** a surface not yet wired to
  data renders its label, a one-line "what you'll see here" description, and a
  muted reason line (e.g. "Awaiting Deputy reporting") — never fabricated
  numbers. Distinct from an empty state, which means "the data exists but is
  empty right now".

- **Lists of records — the shadcn "data table".** Any screen listing records
  uses `components/data-table/data-table.tsx` (TanStack Table on the shadcn
  `Table` primitives): sortable headers via `DataTableColumnHeader`, an
  optional text filter, a column-visibility menu, and client pagination
  (`pageSize={false}` when the server pages). Numeric columns set
  `meta: { align: "right" }`. Headers and cells never wrap; all tables use the
  shared `Table` scroll container. Keep row content inline and put long detail
  in a right-hand detail sheet outside the row (see below). Don't hand-roll `<table>` markup for new lists.
- **Lineage and flow — n8n-style node graphs.** When the point is *how data
  got here* (pipeline stages, a figure's provenance), draw it as a
  left-to-right node graph with `components/flow/FlowCanvas` (`@xyflow/react`)
  rather than prose or a list. Build the graph as a pure `ColumnGraph` (columns
  of nodes + edges, unit-testable) and let `layoutColumns` place it. Node and
  edge tone reuse the status tokens: `fail` = destructive, `warn` =
  status-conflict (conflicts are resolvable, not errors), `missing` = dashed
  status-missing, `info` = status-info. Only draw edges the API actually
  states — never infer lineage the backend doesn't report. The canvas is
  read-only, scroll-wheel zoom is off so the page still scrolls, and a node's
  `href` makes it a link.
- **Relationships — force-directed networks.** When the point is *what is
  related to what* (what depends on a source, which products sell together),
  use `components/network/NetworkExplorer` (Sigma.js + ForceAtlas2), styled
  after Obsidian's graph view: the canvas is the whole surface; nodes are small
  flat dots sized by their connections, grey unless a colour group matches;
  links are hairlines; labels appear with zoom through Sigma's label grid, so
  they never overprint. Faint colours are opaque mixes toward the card
  background, not transparency (thin translucent WebGL lines vanish). Hovering or selecting a node keeps
  it and its directly linked nodes at full strength, labelled below, draws its
  links in the accent (`--chart-3`) and fades everything further away; no
  outline or label box. Settings float in a
  collapsible top-right card (Filters, Groups, Display, Forces) and the focused
  node's details in a bottom-left card. Colour groups (`NetworkGroupSet`) follow
  the status rule: by default only problems get colour, healthy stays grey.
  Build a pure `NetworkGraph` (unit-testable) and pass it in. The canvas is
  `aria-hidden`; the same nodes are always in the DOM as `NetworkList`, which is
  the only view on a phone. Cap what the backend sends (top-N, per-node edge
  limits): a graph everyone can read beats a complete hairball.
- **Conceptual entity map — 3D constellation.** The Entity map renders the
  documented domain model with `react-force-graph-3d`: an ink canvas, dim gold
  hairlines and small group-coloured nodes. Orbit, zoom and pan are always
  available; selecting a node lights its direct connections and opens the same
  focus-card pattern as the 2D network. The canvas is `aria-hidden`; an entity
  index below it lists every node and is the primary view on a phone. It is a
  conceptual model, never physical schema or live data, and the page says so.

### Information hints, actions and detail panels

Apply these patterns across dashboards, reporting and admin screens. Keep the
manager's current task and any material data qualification visible; choose the
control by what the person needs to do, rather than stacking collapsible boxes.

| Need | Pattern |
|---|---|
| Brief definition or source explanation | Circled `Info` icon beside the label or value; `Tooltip` on hover and keyboard focus |
| Longer supporting notes about one value | The same information button opens a `Popover` on click, Enter/Space or tap |
| Edit settings or targets | Explicit verb-labelled `Button` beside the relevant section heading, opening a right-hand `Sheet` with a labelled form and save feedback |
| Browse many fields, records or source details | Named detail action with useful counts, opening a right-hand `Sheet` with section navigation and the selected section's content |

Use existing shadcn `Button`, `Tooltip`, `Popover` and `Sheet` primitives and
semantic tokens. Native triangle disclosures and stacks of accordion cards are
not the dashboard/admin pattern for explanations, editing or field catalogues.
Tree expansion may retain its own hierarchy controls.

- **Hints:** keep the preview brief; full notes remain reachable on touch and
  keyboard. The icon button has a contextual accessible name (e.g. "Source notes
  for Food sales") and visible focus. The weekly-report reference uses a 16px
  `Info` glyph in a 32px round ghost button and a 200ms hint delay. Preserve
  usable target spacing. Suppress the tooltip while the full popover is open.
- **Trust:** status text, units, missing/denied states and consequential caveats
  remain visible alongside figures. Hints provide supporting explanation rather
  than concealing whether a figure is usable. Missing values stay missing.
- **Actions:** name the task ("Edit weekly targets", "All report fields",
  "Wastage reasons"). Keep edit actions distinct from explanatory icons. Retain
  permission checks, validation, pending/error states and save feedback.
- **Large detail:** show category names and relevant total/unavailable counts at
  the entry point or in navigation. Present one selected section at a time,
  retaining access to every field, unit and source note. Use a wide sheet for
  dense data and a narrower one for forms; adapt navigation at narrow widths and
  contain table scrolling within the panel.
- **Navigation and focus:** store the panel, selected section and current record
  or reporting period in the URL. Preserve existing filters on open/close and
  reload. Back closes a panel opened from the page; closing a direct panel link
  removes panel state while retaining scope. Escape closes the topmost overlay
  first, so dismissing a notes popover leaves its sheet open. Return focus to the
  invoking control, including after reload via a stable fallback trigger.

Implementation references: weekly-report
[`SourceNotes`](../../frontend/app/(app)/weekly-report/report-sections.tsx),
[`FieldCatalogue`](../../frontend/app/(app)/weekly-report/report-details.tsx),
[`TargetsEditor`](../../frontend/app/(app)/weekly-report/targets-editor.tsx) and
[`useReportPanel`](../../frontend/app/(app)/weekly-report/use-report-panel.ts).
These are existing page-local examples, not a precedent for new inline controls.
When adopting or changing this pattern, put the required interaction in a named
component following [DESIGN.md](../../DESIGN.md#component-first-implementation);
keep its API limited to the current task.

For adoption, verify hover/focus/tap access, nested Escape, focus return, Back,
reload and shared URLs; check desktop and narrow widths, permission denial and
missing data. Document-only pattern changes do not imply other screens have been
migrated.

### Actionable issue summaries

Problem counts use the shared `StatCard` action: activate any part of the card to
open a URL-backed filtered list or evidence panel. Keep a visible task label,
keyboard focus, a clear filter reset, and the original reporting scope. Source
qualification panels include the relevant recovery link, or Data health when no
more specific recovery route exists. Definitions remain explanatory popovers.

Invoice mismatch cards filter checks by type. Each check opens a right-hand review
sheet with its evidence, next step, and permitted actions. Owner acceptance needs
a reason and records the actor; it accepts a documented exception, never verifies
amounts, releases held invoices or resolves missing evidence. Accepted exceptions
remain discoverable and invoice detail keeps the data qualification. Extraction
retry requires an explicitly selected attributable PDF and a reason, and reports
whether processing applied; a failed retry never implies resolution.

### Relational query builder

The Data explorer Query tab starts with the first authorised dataset and up to four
fields from its authorised field endpoint, preferring non-nullable fields. Defaults
show original row values rather than implicit aggregates. Labels and inline help explain
filters, grouping, sorting, relationships and row limits. Saved advanced filter trees
are retained unchanged; the simple filter editor offers a clear action to replace them.

Optional 30-second auto-refresh reruns the last submitted query while the page is
visible. Draft edits require Run query; polling never applies unfinished edits or
triggers source ingestion. Results show refresh time, qualifications and limit notices;
a failed refresh keeps the last successful result with a visible error. Saving stores
the current setup, not a result snapshot.

## 7. Open items

- Type scale / spacing density — set by `ui-direction.md` (Geist, 24px page titles); revisit only
  if a specific screen (e.g. the reconciliation drill-in table) proves
  genuinely too dense once built.
- Role/permission admin screen — no design yet, not yet scheduled.
- Reconciliation view's field list — blocked on PRD open questions (§3).
- Frontend architecture follow-ups (server-state caching, transport errors,
  editor/explorer decomposition) — proposed in [`../frontend/`](https://github.com/stirlingwdonaldson/goldys/blob/b2377f979742c74b8504f6ddf57acd3460390025/docs/frontend/audit.md),
  not yet approved.
