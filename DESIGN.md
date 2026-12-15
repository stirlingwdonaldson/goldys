# DESIGN.md

Entry point for design tools and agents. The approved, authoritative design docs are:

- [`docs/design/ui-direction.md`](docs/design/ui-direction.md): visual direction, tokens,
  responsive rules, shared building blocks. Tokens live in `frontend/app/globals.css`.
- [`docs/design/design-system.md`](docs/design/design-system.md): principles, screen
  inventory, reconciliation / data-table / node-graph interaction patterns. For
  dashboard and admin explanations, edits or drill-ins, use its
  [information hints, actions and detail panels](docs/design/design-system.md#information-hints-actions-and-detail-panels).

For a fast local loop (no backend, design gallery, variant switcher, screenshots) see
[`docs/design/ideation-loop.md`](docs/design/ideation-loop.md).

Navigation groups, the page template, the 8px grid and clicks-to-goal targets are in
[`docs/design/information-architecture.md`](docs/design/information-architecture.md).

Where `ui-direction.md` names Geist, gold or HSL tokens, the editorial warm decision
above supersedes it. Read both before changing UI. Refinement preserves this direction; replacing it needs an
approved spec first.

## Constraints that override generic design advice

- **Calm and trustworthy, not flashy.** This is a reconciliation and reporting tool for
  money and labour data, closer to a banking dashboard than a marketing site. Don't apply
  "bolder", "delight" or "overdrive" treatments, decorative motion, or landing-page
  patterns.
- **Editorial warm: ink, stone and one orange.** Pages sit on warm stone with ink
  text and light display headings. Orange (`--color-brand`, BoardUI's accent ramp,
  `Button` `default`/`brand`) is for the action that matters on a screen. Teal is the
  second data colour. See [the decision](docs/decisions/2026-12-15-editorial-warm-boardui.md).
- **Never hide absence or conflict.** "No data from source X", conflicts and permission
  denials are first-class visible states. A missing value is never rendered as 0.
- **Status vs identity colours.** Status pills (`success`, `conflict`, `missing`,
  `info`, `failed`) carry state; source tiles (Lightspeed violet, CTB teal, OpenTable
  magenta, Tanda blue via the `source-deputy` token) carry identity only. Conflicts
  are amber (`--color-status-conflict`), never the brand orange.
- **Desktop-first, light mode only**, Goldy's components in `frontend/components/ui`
  drawn with [BoardUI](https://www.boardui.com) recipes (`frontend/components/base`)
  over Radix behaviour, Inter type, `tabular-nums` on every figure, en-AU formatting
  via `frontend/lib/format.ts`.
- **Detail opens in a right-hand Sheet** with its state in the URL, not a page swap.
- Platform: `web` only.

## Component-first implementation

For every frontend change, including small fixes and API-driven screens:

1. Inspect the [shared building blocks](docs/design/ui-direction.md#shared-building-blocks)
   and search `frontend/components/` for the interaction before writing JSX. Read
   the closest component and its callers to understand its supported states.
2. Compose screens from Goldy's components for tables, dropdowns, filters, forms,
   dates, actions, feedback and detail panels. Reuse the existing component; extend
   its API when the required behaviour is missing. Basic shared controls such as
   `Button` and `Input` may be used directly when they fully express the interaction.
3. If no suitable component exists, build a named component in
   `frontend/components/` as part of the task, then consume it from the screen.
   Put domain-specific compositions in the corresponding feature folder and
   general controls with the shared components. First use is enough: do not wait
   for a second screen to establish consistent styling, labels and states.
4. Keep BoardUI, Radix and semantic HTML as implementation foundations inside those
   components. Pages supply data, actions and layout; they do not rebuild table
   mechanics, select trigger/content/item markup, or bespoke native form controls.
   Custom means Goldy's presentation and behaviour, with established keyboard,
   focus and accessibility handling preserved. Avoid empty wrappers that merely
   rename a primitive without owning a meaningful UI contract.
5. Before finishing, identify which components were reused, extended or added.
   Check the changed screen for duplicated controls and raw `<table>`/`<select>`
   markup. Verify keyboard/focus behaviour, narrow-width overflow and relevant
   loading, empty, missing, failed and denied states. Explain any necessary
   exception with its concrete limitation; fewer lines is not an exception.

A reusable record list uses `DataTable` and its column factories. A specialised
report matrix may need its own shared presentation component built on `Table`;
it does not need artificial sorting or paging. A dropdown should expose its
options, value, label and change handler through a Goldy's control, with the
primitive composition owned there. Keep new APIs limited to the current need.
