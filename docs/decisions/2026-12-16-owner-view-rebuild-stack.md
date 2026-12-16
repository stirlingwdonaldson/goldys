# Owner-view rebuild: stack and build approach

**Status:** Accepted 2026-12-16 (design session with the owner; nothing built yet)

The frontend will be rebuilt from first principles, starting with the owner/GM view. The
structure is in [the information architecture](../design/information-architecture.md).
This record covers the technical choices and why they were made.

## Decisions

### A fresh Next.js app, alongside the current one

The rebuild is a new Next.js app beside `frontend/` (for example `web/`). It copies over only
what holds value:
- the typed `Api` contract, with its live and demo implementations;
- the en-AU formatting helpers;
- the rules for missing, partial and denied states.

The current app keeps serving until the owner view reaches parity, then it is retired.

Why:
- A new component layer and an old one would clash in one CSS build.
- Rebuilding page by page in place would let the old structure leak in.
- A codebase with one way of doing things is the biggest single factor in the quality of
  agent output. The GM, who uses Claude heavily, is expected to contribute.

### Next.js over TanStack Start

The owner wants server rendering, sound security, a fast developer experience, and a
codebase that agents and a non-specialist contributor can grow in unexpected directions.

- Next.js wins on agent fluency and ecosystem maturity. Sentry, Playwright and the
  design loop already work with it.
- TanStack Start's main advantage is type-checked routes and URL state, which make agent
  mistakes fail loudly. That was weighed and judged smaller than Next's fluency and
  ecosystem advantage.

Guardrails that make Next's quiet failures loud:
- All data access goes through one typed server-side API client.
- No ad-hoc server actions; mutations go through one audited pattern.
- All URL state (period, Food/Bev/Both, open sheets, scenario inputs) uses `nuqs` with
  typed parsers.
- `server-only` imports, plus lint rules that ban data fetching in client components.
- The Next version is pinned and patched promptly. It has had serious CVEs, including
  the 2025 middleware authorisation bypass and the RSC remote-code-execution bug.

**Security boundary.** The frontend server holds only an httpOnly session cookie and
forwards it to the Java API. All authorisation stays in Java. Neither framework is a trust
boundary.

### shadcn on Base UI

Components start from shadcn and become Goldy's own components on top. Base UI was chosen
over Radix as the primitive layer:
- Base UI is the actively developed line. Radix development has slowed since its
  authors moved to Base UI.
- Base UI natively provides Combobox, Autocomplete, NumberField, Meter and multi-select.
  These are the controls that target, budget and scenario entry need, and Radix lacks
  them.

Trade-off: agents know Radix's `asChild` better than Base UI's `render` prop. The rebuilt
app's agent instructions must state the `render` convention; a type error catches the
mistake.

### Remix Icon

Remix Icon stays the single icon set. Other sets are not added alongside it.

### shadcn Charts, with ECharts as the fallback

shadcn Charts covers the standard charts. ECharts is used only for chart types shadcn
Charts does not support, such as the variance bridge (waterfall) and the weekday × hour
heatmap. Pages use Goldy's chart components, never either library directly. That way
a library can be swapped without touching pages.

## Visual language is not decided

The rebuilt app's visual language is **open**: colour, typography, spacing scale, radii,
density and every other value declared in CSS. The editorial-warm look,
[the BoardUI decision](2026-12-15-editorial-warm-boardui.md), the 8px grid rule and Inter
apply only to the current `frontend/` app. They do not carry over by default.

What is fixed is structure:
- a sidebar;
- a right-hand Ask Goldy's panel that can expand to a full page;
- right-hand sheets for single records;
- the page templates in the information architecture.

## Consequences

- `frontend/` is in maintenance until it is retired. New owner-view work goes to the new app.
- The new app needs its own agent rules, covering component-first work, the Base UI
  `render` convention and the guardrails above, before the first feature lands.
- Backend: a migration adds `complete_week` to `weekly_report_snapshot` for week-to-date
  downloads. The target store (`weekly_report_target`) must be extended for percent,
  band and budget-line kinds.
