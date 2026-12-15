# Editorial warm style on BoardUI

**Status:** Accepted 2026-12-15 (local prototype, not yet merged)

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

## Not covered

BoardUI's chart cards need recharts 3; the frontend stays on recharts 2.15.4, so
those cards remain in `design-lab/` only.
