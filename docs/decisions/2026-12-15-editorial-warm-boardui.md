# Editorial warm style on BoardUI

**Status:** Accepted 2026-12-15

The owner chose the "editorial warm" dashboard (variant B of the December style
prototypes) and BoardUI's components as the app-wide look. This supersedes the
colour, type and primitive parts of [UI direction](../design/ui-direction.md); its
interaction rules (inset panel, soft status pills, source identity, detail sheets,
visible absence) still apply.

## What changed

- The frontend moved to Tailwind 4, which BoardUI requires.
- BoardUI components live in `frontend/components/base`. They are re-tinted by
  re-pointing two ramps in `frontend/styles/goldys.css`: neutrals to warm stone and
  the accent to orange (`#f07a3a`).
- `frontend/components/ui` stays the app's component layer with its existing APIs.
  Its components draw with BoardUI recipes: `Button` and `Badge` use BoardUI's
  button and chip styles, `Checkbox` and `Switch` use BoardUI's glyph and track, and
  the Radix menus, popovers, dialogs, sheets, tabs and tables share
  `components/ui/surfaces.ts`. Keeping Radix behaviour avoided rewriting every
  call site; screens can move to BoardUI's React Aria components one at a time.
- App tokens in `frontend/app/globals.css` are plain hex `--color-*` values so
  charts and graphs can read them from JS without HSL conversion.
- Type moved from Geist to Inter, BoardUI's typeface.

## Colour meaning

- Orange is the brand action colour. Conflicts move from orange to amber
  (`#a86b00`) so a conflict never reads as the brand action.
- Charts keep their meaning: `--color-chart-1` is good or healthy (now teal),
  `--color-chart-2` is bad or failed (red), and further series use source hues.

## Implementation notes

These reasons were code comments in the BoardUI branch; the comment policy moves them here.

- **One control scale.** Every control is 36px tall with 12px corners (32px and 8px
  when small), set in `frontend/components/ui/surfaces.ts`. Layout spacing sits on an
  8px grid (even Tailwind steps; `0.5` is allowed as a 2px optical nudge), enforced
  by `frontend/tests/spacing-grid.test.ts`.
- **Text utilities and tailwind-merge.** The `text-*` utilities defined in
  `frontend/styles/typography.css` through `@theme` must be registered as font sizes
  in `frontend/utils/cx.ts` and `frontend/lib/utils.ts`. Otherwise tailwind-merge
  treats them as colours and drops a real `text-<colour>` class.
- **Classes written out in full.** Class names chosen at runtime, such as the
  `from-*` surface on `ScrollFade`, are written as complete strings so Tailwind can
  find them.
- **React Aria popovers.** BoardUI's menus and date pickers set `isNonModal` to avoid
  the scroll lock, which also disables outside-press dismissal and makes pressing
  the trigger reopen the popover. `frontend/utils/use-dismiss-on-outside-press.ts`
  restores both: an outside press closes the popover, and only the very next open
  in the same click is swallowed, so no stale suppression remains.
- **Date picker month.** `DatePicker` remounts its calendar each time it opens so the
  shown month follows the committed value, including when an external trigger opens
  it.
- **Directionality.** `components/foundations/direction` keeps CSS direction, React
  Aria keyboard behaviour and portalled menus in sync from one language tag.
- **Chevrons.** `components/foundations/icons/chevrons.tsx` holds the Board UI Figma
  chevrons, which are not Remix icons; paths are copied unchanged.
- **Design loop.** `bun run design` sets `DESIGN_PREVIEW=1`, which rewrites `/api/me`
  to a local stub so the app renders signed in on demo data with no backend. The
  stub answers 404 without that variable, so it is inert in production builds; the
  `/design` gallery and the prototype variant bar do not render in production either.
  `bun run shots` screenshots routes into `.shots/` (see
  [ideation loop](../design/ideation-loop.md)).
- **Home order.** Home follows the owner's jobs
  ([information architecture](../design/information-architecture.md)): how last week
  went and the report action, what blocks the report, the week's shape, then the
  other areas. The previous Home stays in
  `components/dashboard/production-dashboard.tsx`.
- **Sidebar.** The ink sidebar was chosen from four compared versions in December
  2026. It collapses to icons below 1024px.

## Not covered

BoardUI's chart cards need recharts 3; the frontend stays on recharts 2.15.4, so
those cards remain in `design-lab/` only.
