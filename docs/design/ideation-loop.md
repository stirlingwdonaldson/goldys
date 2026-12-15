# Front-end ideation loop

The fastest path from a design idea to seeing it in the real app, with no backend.

## Run it

```bash
cd frontend && bun run design      # http://localhost:3000
```

`bun run design` is `next dev --turbopack` with demo data on and `/api/me` answered by
a local stub (`app/design-preview/me/route.ts`), so every screen renders signed in as an
owner with demo fixtures. Postgres and the Spring backend are not needed. Turbopack
gives near-instant hot reload for components and `globals.css` token edits.
`bun run dev:fast` is the same Turbopack server against the real backend.

If a page still shows the live/empty state, demo mode was switched off in this browser:
toggle it back on in Settings (it is stored in `localStorage["goldys-demo-mode"]`).

## Where to look

| URL | Use |
|---|---|
| `/design` | Gallery of tokens (colour, type), buttons, badges, stat cards and every state (loading, empty, error, denied, awaiting). Tweak a token or shared component and see all of it at once. |
| `/design/example?variant=A` | Template for comparing structurally different variants. Flip with the floating pink bar or ←/→. |
| Any real route | Real shell, real density, demo data. Best place to judge an idea. |

`/design` and `/design/example` 404 in production builds; the variant bar never renders in production.

## Trying variants on a real page

Follow the repo's `prototype` skill (`.claude/skills/prototype/UI.md`). The shared pieces exist:

```tsx
import { PrototypeVariants } from "@/components/prototype/variant-switcher";

<Suspense>
  <PrototypeVariants variants={[
    { key: "A", name: "Current", render: () => <Current data={data} /> },
    { key: "B", name: "Ledger", render: () => <Ledger data={data} /> },
  ]} />
</Suspense>
```

Keep the page's data fetching above the switcher; only the rendered subtree changes.
`useVariant(keys)` is exported for finer-grained switches inside one layout.
Variants stay on a throwaway branch; fold the winner in properly (DESIGN.md rules apply).

## Screenshots and side-by-side

With the design server running:

```bash
bun run shots                                   # key screens
bun run shots /sales /weekly-report             # chosen routes
bun run shots /sales --variants A,B,C           # one per ?variant=
bun run shots /sales --widths 1440,1024         # several widths
```

Output goes to `frontend/.shots/<timestamp>/` (git-ignored) with an `index.html`
contact sheet for comparing shots side by side. Agents can read the PNGs directly to
check their own UI work.

## BoardUI design lab

`design-lab/` is a separate Next.js app for trying [BoardUI](https://www.boardui.com)
components in the editorial warm style before anything moves into `frontend/`. It is
separate because BoardUI needs Tailwind v4 and recharts 3, while `frontend/` uses
Tailwind 3 and recharts 2.

```bash
cd design-lab && bun install && bun run dev     # http://localhost:3100
```

- `styles/goldys.css` re-tints BoardUI by re-pointing its neutral ramp to warm stone
  and its accent ramp to orange. Every BoardUI semantic token follows.
- `components/goldys/editorial.tsx` holds Goldy's own B-style pieces (panels, big
  figures, tick bars, hatched columns, week strip, gauge, variance list).
- `components/goldys/gallery.tsx` is the gallery page. Figures in it are sample values.
- Add components with `DO_NOT_TRACK=1 BOARDUI_TELEMETRY_DISABLED=1 bunx boardui@0.5.13 add <name>`
  from `design-lab/`, or through the BoardUI MCP server in `.mcp.json` (pass
  `projectDir` = the `design-lab` folder). Pro components need a licence.
- Screenshot it with `bun run shots / --base http://localhost:3100` from `frontend/`.
