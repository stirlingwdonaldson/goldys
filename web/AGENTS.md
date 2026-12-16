<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# web/: the owner-view rebuild

The owner/GM app that replaces `frontend/`. The root `AGENTS.md` still applies.
Structure is fixed by [the information architecture](../docs/design/information-architecture.md);
stack and guardrails by [the stack decision](../docs/decisions/2026-12-16-owner-view-rebuild-stack.md);
the skeleton's seams by [the skeleton decision](../docs/decisions/2026-12-16-owner-view-skeleton.md).
The visual language is [restrained glass](../docs/decisions/2026-12-16-owner-view-visual-language.md):
change it through the theme tokens in `app/globals.css`, never per page.

## Run and verify

From `web/`, with Bun:

- `bun run demo` serves demo data on :3000. Sign in with any email and password.
- `bun run dev` uses `GOLDYS_API_MODE` (unset: demo in development, live in production)
  and `BACKEND_ORIGIN` (default `http://localhost:8080`) for the Java API.
- Done means `bun run typecheck && bun run lint && bun run test && bun run build`, run
  one after another, then the change observed in a browser in demo mode.

## Seams

- **Data:** `getApi()` from `lib/api/server.ts` in server components and route handlers.
  It forwards the session cookie to Java; Java does all authorisation. To add a method,
  follow the frontend-api-method skill with these paths: the contract is
  `lib/api/types.ts`, `live.ts` and `demo.ts` are the adapters, and pages call the method
  on the server. Port types and fixtures from `frontend/lib/api` rather than rewriting them.
- **Mutations:** a route handler that checks `isSameOrigin`, calls the Api and answers
  with `seeOther`, as `app/auth/` does.
- **URL state:** period, Food/Bev/Both and every new piece of shared or reloadable state
  go through typed nuqs parsers in `lib/url-state/`. Client code uses `useUrlState()`;
  server code uses `loadUrlState()`.
- **Layout:** pages fill the slots of a template in `components/templates/`
  (`HomeBriefing`, `AreaPage`, `PlanTabs`). Change a layout in its template and in the IA
  doc's Templates section, never in a page.
- **Navigation:** `lib/nav.ts`. **States:** `components/states/`.
- **Shared Goldy's components:** `components/metrics/` (MetricTile, DeltaChip, VerdictBlock,
  BandIndicator), `components/charts/` (ChartCard and the charts), `components/tables/`
  (DataTable, MatrixTable, RecordSheet), `components/briefing/` (Home blocks),
  `components/controls/`, `components/layout/` and `components/states/`. Every one is shown
  at `/components`; check there before building a new one. Format figures with `lib/format.ts`.

Lint enforces: `fetch` only inside `lib/api/live.ts`, no `"use server"`, nuqs hooks only
via `lib/url-state/hooks.ts`, Remix Icon only, Base UI only.

## Components

Follow DESIGN.md's component-first workflow. Add primitives with the shadcn CLI
(`bunx --bun shadcn@latest add <name>`) into `components/ui/` and leave them stock, apart
from deleting the code comments [the comment policy](../docs/operations/comment-policy.md)
bans;
Goldy's components compose them in a feature folder under `components/`.

Responsive layout: anything inside the shell sizes by its container (`@container` and
`@md:`-style variants), because the sidebar and the docked Ask panel change its width.
Use viewport breakpoints (`sm:`, `useMediaQuery`) only for what the viewport itself
bounds: popovers, sheets and whether a panel docks. Check layout with the
responsive-layout-check skill.

Base UI composes with the `render` prop, not Radix's `asChild`:

```tsx
<SidebarMenuButton render={<Link href="/sales" />}>Sales & menu</SidebarMenuButton>
```

A component that renders a `<button>` by default also needs `nativeButton={false}` when
`render` gives it another element. For a link that looks like a button, use
`<Link className={buttonVariants()}>`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
