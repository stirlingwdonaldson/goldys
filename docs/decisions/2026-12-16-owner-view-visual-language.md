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
- **Surfaces:** card 74% white, popover 88%, sidebar 62% (dark: deep navy at 72%, 90%,
  60%). `--background` is 72% white because the stock primitives use it for outline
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
- **Radius:** base 10px for controls; cards 16px (`--radius-xl` is 1.6× the base), with
  the rest of the scale stepping evenly from it.
- **Shadows:** `--shadow-xs` to `--shadow-lg` are softer, longer and cooler than
  Tailwind's defaults.

Contrast was checked against the brightest and darkest points of each backdrop with the
surfaces composited over them. The weakest text pair is muted text straight on the dark
backdrop at 5.4:1; everything else is 5.5:1 or better.

## Not yet tokens

The direction mock-ups also used good and bad delta colours (light `#0f6b3c` / `#b42318`
on pale chips; dark `#7ee2a8` / `#ff9b8f`), always paired with ▲/▼ and a word. They become
tokens with the first component that shows a delta, not before.

## Consequences

- Translucency depends on `backdrop-filter`. Without it, surfaces fall back to their
  translucent fills, which still meet contrast over the backdrop but not over busy content.
- Anything new that floats over content (a new overlay primitive) needs its `data-slot`
  added to the glass rule, or the `glass` class, or it will look see-through.
