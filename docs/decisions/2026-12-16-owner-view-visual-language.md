# Owner-view visual language: restrained glass

**Status:** Accepted 2026-12-16 by the owner. Applies to the rebuilt app in `web/` only;
`frontend/` keeps its editorial-warm look. Structure stays as the
[information architecture](../design/information-architecture.md) sets it.

## Decision

The owner chose **restrained glassmorphism** from five directions shown side by side on the
same Home screen (glass, Apple-style, precise minimal, warm hospitality, soft-depth bento).
Translucent, frosted surfaces sit over a soft blue–violet backdrop, with text always on a
surface opaque enough to read at a glance.

## Tokens

All of it lives in `web/app/globals.css`, as shadcn theme variables for light and dark.

- **Backdrop:** `--backdrop` is a fixed radial gradient painted on `body`; `--backdrop-base`
  is the solid colour behind it. The page area (`SidebarInset`) is transparent so the
  backdrop shows through.
- **Surfaces:** card 74% white, popover 88%, sidebar 62% (dark: eigengrau-grey at 72%,
  90%, 60%). `--background` is 72% white because the stock primitives use it for outline
  buttons and inputs that sit on glass.
- **Blur:** `--glass-blur` (24px, saturate 160%) through a `glass` utility. Cards,
  popovers, menus, select lists, sheets and the floating sidebar get it from a base-layer
  rule keyed on their `data-slot`, so the shadcn primitives stay stock. Goldy's surfaces
  that are not primitives add the `glass` class (the docked Ask panel, Under development).
- **Accent:** one blue, `#2c5bd6` light and `#8cb0ff` dark, for primary actions, rings,
  the active state and the first chart series.
- **Type:** the system stack `-apple-system, BlinkMacSystemFont, "SF Pro Text",
  "Helvetica Neue", Helvetica, Arial, sans-serif`. SF Pro cannot be self-hosted, so Geist
  was removed rather than kept as a web font. Tabular numerals are set on `html`, so every
  figure lines up.
- **Card surface:** cards carry a white glass edge (`--surface-edge`) and a soft shadow
  (`--surface-shadow`) instead of a dark hairline, with 24px padding (16px for small cards),
  matching the chosen mock-up. An unlayered rule keyed on `data-slot="card"` sets them, so the
  stock `Card` stays unedited.
- **Radius:** base 10px for controls; cards 16px (`--radius-xl` is 1.6× the base), with
  the rest of the scale stepping evenly from it.
- **Shadows:** `--shadow-xs` to `--shadow-lg` are softer, longer and cooler than
  Tailwind's defaults.
- **Dark backdrop:** eigengrau (`#16161d`) fading to near-black (`#0b0b0f`), with two faint
  neutral glows instead of colour, so the dark theme reads as dark grey, not navy. The
  owner asked for it on 17 December 2026.

Contrast was checked against the brightest and darkest points of each backdrop with the
surfaces composited over them. Muted text straight on the dark backdrop, the weakest pair
before, is now 7.1:1 at the brightest glow; everything else is 5.5:1 or better.

## Delta, status and chart tokens

Added with the first components that show deltas and charts (the `/components` gallery):

- **Delta and status:** `--good` (`#0f6b3c` / `#7ee2a8`), `--bad` (`#b42318` / `#ff9b8f`) and
  `--caution` (`#8a4b08` / `#fdc77a`, for partial and conflict). Chips draw them as text on a
  12% tint of the same colour, and always carry ▲/▼/● and a word, never colour alone.
- **Chart series:** `--chart-target` (`#344054` / `#d0d5dd`, dashed or a mark),
  `--chart-last-year` (`#667085` / `#8e99ab`, thin), `--chart-forecast` (`#7a5af8` / `#b9a6ff`,
  dotted) and `--chart-food` / `--chart-bev`, which alias `--chart-2` / `--chart-3` so Food and
  Bev keep one colour everywhere. Actual is `--chart-1`, the accent.

Checked against the brightest backdrop point with the card composited over it: chip text is
5.0:1 or better in light and 6.0:1 or better in dark; the last-year line is 4.6:1 in light.

Dialogs (`dialog-content`) joined the base-layer glass rule.

## Consequences

- Translucency depends on `backdrop-filter`. Without it, surfaces fall back to their
  translucent fills, which still meet contrast over the backdrop but not over busy content.
- Anything new that floats over content (a new overlay primitive) needs its `data-slot`
  added to the glass rule, or the `glass` class, or it will look see-through.
