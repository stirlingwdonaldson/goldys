# Owner-view skeleton: seams and auth

**Status:** Proposed 2026-12-16, for owner review. Records the choices made while building
step 1 of [the information architecture's build order](../design/information-architecture.md#build-order)
in `web/`, under [the stack decision](2026-12-16-owner-view-rebuild-stack.md).

## Data seam

- One `Api` interface (`web/lib/api/types.ts`) with live and demo adapters, reached only
  through `getApi()` in `web/lib/api/server.ts`. Pages never see which adapter is in use.
- Adapters take a cookie jar instead of reading `next/headers` themselves, so both are
  tested without a Next request.
- Demo or live is a server setting, `GOLDYS_API_MODE`, not a browser toggle as in
  `frontend/`. Unset means demo in development and live in a production build, so a
  deployment cannot serve demo data by accident; any other value stops the server.
- Live forwards the browser's cookies to Java and relays the cookies Java sets on login.
  Logout sends the `XSRF-TOKEN` cookie as the CSRF header and clears the local session
  even when Java refuses.

## Auth

- Sign-in and sign-out are HTML form posts to route handlers in `web/app/auth/`. They work
  without JavaScript and keep mutations out of server actions. Each handler rejects a
  cross-origin `Origin` and redirects with 303.
- The signed-out redirect is a server check in the `(app)` layout. `proxy.ts` only copies
  the requested path into a header so the redirect can return there; it makes no auth
  decision, in line with the stack decision's warning about middleware bypasses.
- Demo mode has its own sign-in: any email and password set an httpOnly demo cookie. In
  `frontend/`, sign-in was always live, even in demo mode. The skeleton needed a
  signed-out state without a running backend.
- Not ported yet: the forced password change (`mustChangePassword`) and change-password
  page.

## URL state

- Period is `week:<Monday>`, `month:<YYYY-MM>`, `fy:<year it ends>` or
  `range:<start>..<end>`; Food/Bev/Both is `scope=food|bev|both`. Absent means this week
  and Both, and the defaults are left out of URLs. A range that covers exactly one week,
  month or financial year is stored as that period, so each span has one URL and one label.
- The period picker is Goldy's `DateRangePicker` (`components/controls/`), built from
  shadcn's calendar and popover because shadcn has no range picker with presets. Its
  presets follow the venue calendar (weeks from Monday, financial years) instead of
  calendar years, and there is no "All time", which has no like-for-like comparison.
- A copied link names an absolute period, except "this week", which stays relative.
- Navigation links carry the current period and scope.
- "Today" is the date in Australia/Melbourne. The trading-day rule (a day ends at close)
  is not applied yet.

## Shell and templates

- The sidebar is shadcn's floating variant, collapsing to icons (`variant="floating"`,
  `collapsible="icon"`), and remembers its state in shadcn's `sidebar_state` cookie. Its
  navigation, settings link and user menu follow shadcn's `sidebar-16` block.
- Settings holds the light/dark theme, defaulting to the device's setting. The choice is
  kept per browser (next-themes local storage), not on the user's account.
- The period switcher and Food/Bev/Both toggle sit in the shared header on every page.
  The templates' header slot holds only the title and the page's primary action. An area
  where Food/Bev/Both does not apply will need a way to hide the toggle.
- `AreaPage` has an `underDevelopment` slot at the end, which the IA's Area template does
  not list. Sales & menu and Guests use it for their under-development sections.
- Ask Goldy's panel open/closed lives in memory, not the URL, because a shared link should
  not open someone else's panel. The full page receives the originating page as `from`.
- Ask itself is recorded in [the Ask Goldy's decision](2026-12-17-ask-goldys-streaming.md).
- Ask docks beside the page only from 1280px wide; narrower windows show it as a sheet,
  so a docked panel never squeezes the page to phone width on a small laptop.
- The header lays itself out by its own width (container queries), not the window's,
  because that width changes with the sidebar and the docked Ask panel. It is always one
  row: when space runs short the Demo badge goes first (below 672px), Ask shows only its
  icon (below 896px), and the period label truncates last, with the full label in its
  tooltip and accessible name.
