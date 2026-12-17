# Owner view: cap concurrent requests to the Java API

**Status:** Accepted 2026-12-18. Follows the
[default-route decision](2026-12-17-owner-view-default-route.md), after the first
production sign-ins.

## Problem

Server components in `web/` load each page's data with `Promise.all`. Home alone sent
about 25 requests to Java at once, 14 of them one reservation summary per day. Java's
database pool has 10 connections. Production showed 10 active and 26 waiting, requests
timing out after 30 seconds, sign-in taking about a minute and a second tab not loading.

## Decision

- Home reads bookings with `GET /api/reservations/daily` for the week and for the same
  week last year: two requests instead of fourteen. A date the range omits is missing,
  as a `204` from the per-day endpoint was.
- `web/lib/api/limit.ts` holds a FIFO limiter. `send` in `web/lib/api/live.ts` runs every
  backend request through it, so at most `BACKEND_MAX_CONCURRENCY` (default 4) are in
  flight per Node process. Others wait their turn.
- The limiter lives on `globalThis` under `Symbol.for`, so every server bundle in the
  process shares one queue.
- A request keeps its slot until its body is read in full, then hands a buffered
  `Response` back, so the cap counts whole requests rather than time to first header.
  No live method streams a body; one that does would need its own path rather than
  holding a slot for its whole stream.
- A slot is freed in `finally`, so errors and aborts never leak one.

## Not collapsed

These still send one request per week or day and rely on the cap:

- **Labour chart:** weekly Labour % is a ratio Java computes per range. A single range
  summary returns only the whole range's ratio.
- **Targets and forecast:** `/api/reports/weekly/targets` takes one week.
- **Sales trend top sellers:** `/api/dashboard/top-sellers` totals the whole range.

Weekly reports were already read in multi-week chunks.

## Consequences

A cap of 4 per process leaves Java's pool room for the classic app, connectors and
scheduled jobs. Pages with many requests now queue in `web/` instead of in Java's pool, so
a slow request delays the ones behind it rather than exhausting connections. Raise
`BACKEND_MAX_CONCURRENCY` only together with Java's pool size.

## Session lane

Superseded in part by [the streaming decision](2026-12-18-owner-view-streaming.md):
`/api/me` and `/api/auth/*` now use their own lane of 2, so sign-in and the page shell never
wait behind report calls. The data lane keeps the cap of 4 described above.

## Timeout

Each request gets 60 seconds (`BACKEND_TIMEOUT_MS` in `web/lib/api/live.ts`) from the moment it takes
a slot, covering the response body. Without it, a stalled backend response would hold one of the
four slots until the HTTP client's own timeout (about five minutes) and could block sign-in for every
user of that process. A timed-out request surfaces as the usual network error.
