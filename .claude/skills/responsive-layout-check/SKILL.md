---
name: responsive-layout-check
description: Check and fix mechanical layout correctness (overflow, clipping, wrapping, stacking) across widths and themes. Use after changing UI layout, components or theme tokens, or when something is cut off or wraps badly at some width.
---

Goldy's integration: follow `docs/agents/skills.md`; use the host skill loader or read the named skill directly.

# Responsive layout check

This skill covers **mechanical correctness** only: every element fits its container,
nothing is cut off, and things wrap or stack when, and only when, they run out of room.
It takes no view on aesthetics. Spacing, colour, type scale and hierarchy belong to
`DESIGN.md` and the visual-language decision; leave them as they are unless they cause
one of the failures below.

## Matrix

Run the check on every cell. A cell passes when the snippet reports nothing and a look
at each section finds none of the failures below.

- **Widths:** 375, 768, 1024, 1280, 1440px.
- **Shell:** sidebar open and collapsed. The Ask panel docked (≥1280px) and as a
  sheet (narrower).
- **Theme:** light and dark (the `d` key toggles in the owner view).
- **Content:** the longest realistic figures and labels the screen can receive, plus its
  loading, missing, denied and empty states.

The shell changes the width a component gets at a fixed viewport, so the same viewport
must be checked with each shell state.

## Steps

1. Open the page in a browser the agent can drive and set the first cell.
2. Run the snippet below in the page. Read every reported element.
3. Look at each section for the failures in the reference; the snippet finds overflow,
   not wrapping or readability.
4. Fix in the shared component or theme token that owns the element, then re-run the
   cell. Page-level overrides leave every other use of the component broken.
5. Repeat for every cell. Done means a clean snippet and no reference failure in any cell.

## Overflow snippet

Paste into the page console or evaluate through the browser tool. It lists the page's
horizontal overflow, elements that pass the viewport, and elements whose content is
wider than a box that clips it.

```js
(() => {
  const vw = document.documentElement.clientWidth;
  const out = [];
  const name = el => el.tagName.toLowerCase()
    + (el.id ? `#${el.id}` : "")
    + (el.dataset.slot ? `[data-slot=${el.dataset.slot}]` : "")
    + ` "${(el.textContent || "").trim().slice(0, 40)}"`;
  if (document.documentElement.scrollWidth > vw)
    out.push(`page scrollWidth ${document.documentElement.scrollWidth} > viewport ${vw}`);
  for (const el of document.body.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.position === "fixed") continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    if (r.right > vw + 1 || r.left < -1) {
      let p = el.parentElement, scrolls = false;
      while (p && p !== document.body) {
        if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) { scrolls = true; break; }
        p = p.parentElement;
      }
      if (!scrolls) out.push(`past viewport (${Math.round(r.left)}–${Math.round(r.right)}): ${name(el)}`);
    }
    const clips = /(hidden|clip)/.test(cs.overflowX) && cs.textOverflow !== "ellipsis";
    if (clips && el.scrollWidth > el.clientWidth + 1)
      out.push(`clipped ${el.scrollWidth - el.clientWidth}px: ${name(el)}`);
    if (el.children.length === 0 && cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth
        && !el.title && !el.getAttribute("aria-label"))
      out.push(`truncated with no full value: ${name(el)}`);
  }
  return out.length ? out : "no overflow";
})();
```

The snippet skips 1px boxes, so visually hidden (`sr-only`) text stays quiet. Two reports
are deliberate: an element inside a horizontal scroller (a wide table in an
`overflow-x-auto` wrapper), where the scroller itself must fit and scroll; and labels in
an icon-only collapsed sidebar, which clip on purpose.

## Reference

### Overflow and clipping

- **Page overflow:** `scrollWidth` of the document exceeds the viewport. Find the widest
  descendant; it is usually an unshrinkable flex or grid child, a fixed width, or a long
  unbroken string.
- **Clipped by a card:** a card or panel with `overflow-hidden` (often there for rounded
  corners or glass) silently cuts off text or figures. The content is wider than the box;
  fix the content's sizing rather than removing the clip.
- **Escaping a container:** an element's right edge passes its own scroll container
  while the page itself looks fine.

### Long figures and labels

- Large numerals shrink, wrap or truncate as their container narrows; a figure is
  clipped in no cell. Size display figures by the container (container-query units
  such as `cqi` inside `clamp()`, or `@container` variants), so a narrow tile in a wide
  viewport still fits.
- A truncated value keeps its full value available: `title` for pointer users and the
  full text in the accessible name (`aria-label` or `sr-only` text).
- Figures that line up in columns or update in place use `tabular-nums`.
- Long labels wrap at word boundaries; unbroken tokens (IDs, emails, URLs) get
  `break-words` or `truncate` with a full value.

### Wrapping and stacking

- **Unwanted wrap:** an item drops to a new line when its row has room, usually a
  missing `min-w-0` or `shrink-0` on the wrong sibling, or a `flex-wrap` on a row that
  should stay inline (label and value, icon and text, chip and caption).
- **Missing stack:** a row stays inline on a narrow container and squeezes its children
  to slivers, or overflows. It should stack or wrap below a container size.
- Flex and grid children default to `min-width: auto` and refuse to shrink below their
  content. Give the child that holds text `min-w-0` (grid: `minmax(0, 1fr)` columns), and
  `shrink-0` to icons, chips and actions that must keep their size.
- `truncate` needs a block or flex child with a bounded width; on an inline element or
  inside an unbounded parent it does nothing.

### Container queries and viewport breakpoints

- Inside an app shell, size by container (`@container` on the parent, `@md:`-style
  variants on children). The sidebar and docked panels change the width a component gets
  at the same viewport, so viewport breakpoints make the wrong call there.
- Use viewport breakpoints only for what the viewport bounds: popovers, sheets, dialogs
  and whether a panel docks.
- A container query needs an ancestor with `container-type`; check one exists between
  the component and the shell, or the variant never fires.

### Touch, overlays and readability

- At touch widths (≤768px), tap targets are at least 44×44px including padding, with
  space between neighbours.
- Sticky and fixed elements (headers, toolbars, docked panels) cover no content: the
  last row scrolls clear of them and focused elements are not hidden beneath.
- Text over translucent or blurred surfaces stays readable in both themes over the
  busiest part of the backdrop; check contrast where the backdrop is brightest.
- Popovers, menus and tooltips stay inside the viewport at 375px and flip or shift
  rather than clip.
