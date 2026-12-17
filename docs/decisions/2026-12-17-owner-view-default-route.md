# Owner view as the default front end, classic app under /classic

**Status:** Proposed 2026-12-17, for owner review. Applies the
[stack decision](2026-12-16-owner-view-rebuild-stack.md) to production routing.

## Decision

- `web/` is the public front end. In `docker-compose.prod.yml` the `web` service takes
  `${BIND_ADDRESS}:${PORT}:3000`; `frontend` publishes no port.
- `web/next.config.ts` rewrites `/api/*` to the backend and `/classic` and `/classic/*`
  to the `frontend` container. `web/proxy.ts` skips both paths.
- `frontend/` builds with `basePath` from `NEXT_BASE_PATH` (default empty, so local
  development is unchanged). Production sets `/classic`.
- Settings in `web/` has an "Open classic app" link. It is a plain anchor, so the browser
  does a full page load into the other app.

## Why

- **Browser `/api` calls stay absolute.** The classic app calls `/api/...` from about 160
  places, including PDF links and an `EventSource`. Prefixing each with the base path
  would touch far more code than proxying `/api` once in `web/`. The classic `/api`
  rewrite sets `basePath: false`, so the classic container still answers `/api` when
  reached directly.
- **One session.** Java sets `JSESSIONID` and `XSRF-TOKEN` with `Path=/`. `web/` relays
  those cookies on sign-in, and the classic app's `/api` calls go through the same
  origin, so signing in to either app signs in to both. Signing out of either signs out
  of both.
- **Rewrite origins are fixed at build time.** Next resolves `rewrites()` during
  `next build` and stores them in the standalone output. The `web` Dockerfile takes
  `BACKEND_ORIGIN` (default `http://backend:8080`) and `CLASSIC_ORIGIN` (default
  `http://frontend:3000`) as build args, and compose passes the same values. Renaming
  either service means rebuilding `web`. Outside Docker, `CLASSIC_ORIGIN` defaults to
  `http://localhost:3002`.

## Paths fixed for the base path

Next adds the base path to `Link`, `router` and `redirect`. These did not use them and now
go through `withBasePath` in `frontend/lib/base-path.ts`, or became a `Link`: the Sentry
tunnel (`/monitoring`), provider icons in `next/image`, the recipe link in sale costing,
recipe filter URLs written with `history.replaceState`, and copied invoice links.

## Consequences

- The backend's login redirect and the classic app's sign-in page still work: the
  classic sign-in page is `/classic/login`, and an expired session in a classic `/api`
  call returns the user to it.
- Two Next proxies now sit in front of classic pages (`web`, then `frontend`). API calls
  from either app take one proxy hop, as before.
- Rolling back means publishing the port on `frontend` again and building it without
  `NEXT_BASE_PATH`.

## Old bookmarks

Routes that exist only in the classic app (listed in `CLASSIC_ONLY_ROUTES` in
`web/next.config.ts`) redirect temporarily to the same path under `/classic`, so owners'
bookmarks keep working. Remove a route from the list when the owner view gains its page.
