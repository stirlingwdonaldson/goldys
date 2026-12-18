# Owner view: stream every page and keep backend calls few

**Status:** Accepted 2026-12-18. Follows
[the request limit](2026-12-18-web-backend-request-limit.md) and the
[skeleton decision](2026-12-16-owner-view-skeleton.md).

## Problem

The signed-in Home took 6.9 s before the first byte in production (baseline of
18 December: 6.895 s waiting, DOMContentLoaded 7.0 s, 467 KB of JavaScript in 21 chunks).
Each page awaited all of its backend calls before rendering anything, so the slowest call,
usually the weekly report, decided when the owner saw even the sidebar. Every page also
shipped Recharts, zod and the date picker's date library before it could hydrate.

## Decision

### Server rendering, streamed per slot

- Pages stay server components that fetch on the server. No data moves to the browser.
- `TemplateSlot` wraps every slot in `<Suspense>` and a `catchError` boundary
  (`SectionBoundary`, showing `LoadError` with **Try again**). Templates give each slot a
  skeleton that matches its final layout: `MetricsSkeleton` (built from
  `MetricTileSkeleton`, the tile's own minimum height and loading body), `CardSkeleton`
  with the card's real title where the slot has one, and `PageSkeleton` for route
  loading. An optional slot (Out of target) passes `fallback={null}` and takes no space
  while it waits or when it resolves to nothing.
- Pages start their loads without awaiting and hand each slot an `<Await promise>` whose
  render function builds the slot. Home's loader, `startHomeBriefing`, returns one
  promise per section, so the verdict appears as soon as its four inputs arrive and the
  other blocks follow independently. `loadHomeBriefing` awaits the same promises and
  returns the old model, so its tests and callers are unchanged. Area pages keep one
  loader each and stream the shell first; their slots fill together.
- `app/(app)/loading.tsx` (`RouteSkeleton`, titled from `lib/nav.ts`) and
  `app/(app)/plan/loading.tsx` stream the shell for pages that still await their data
  (Data, Plan, Settings, Ask, invoices). They also make link prefetch fetch that shell
  only: prefetching runs no backend request, measured against a fake backend.
- The auth check stays in `app/(app)/layout.tsx`, before the stream starts, so signed-out
  visitors still get a real redirect status.
- `X-Accel-Buffering: no` on every response asks an nginx-style proxy not to buffer the
  stream. Next's gzip flushes each chunk (first byte in about 60 ms with
  `Accept-Encoding: gzip`), so `compress` stays on.

### Fewer backend calls

- `getApi()` wraps the per-request Api in `memoizeReads` (`web/lib/api/memo.ts`). `getApi`
  is already React `cache()`d per request, so identical reads (same method, same
  arguments) share one request within a render and never across requests or users.
  Only reads listed in `MEMOIZED_READS` are shared. `getPaymentImportQualification` is
  deliberately left out: cash reads it before and after the payment mix to detect an
  import in progress. Any other call (a write) clears the request's shared reads.
- Home reads the weekly report for the week in view and last week in one ranged call
  (`/api/reports/weekly?from=&weeks=2`), and the same for last year, when the weeks are
  adjacent: 4 report calls become 2. The backend computes each week independently
  (`WeeklyReportService.report`), so the weeks are identical. One failure now blanks both
  weeks, as the two calls share every permission check.
- Sales starts its daily top-seller and past-week mix calls with the rest instead of after
  them, removing a waterfall behind the slowest call.
- Ask loads its history and the opened conversation together.

Still not collapsed, for the reasons in the request-limit decision: Labour's weekly
chart, Targets and Forecast (`/api/reports/weekly/targets` takes one week), and Sales'
daily top sellers. Reading targets from multi-week reports would trade 52 cheap calls for
4 of the most expensive ones, so it was not done.

### Request lanes

`web/lib/api/limit.ts` now has two lanes. `/api/me` and `/api/auth/*` use a `session`
lane of 2; everything else keeps the `data` lane of 4 (`BACKEND_MAX_CONCURRENCY`). A
page's shell needs only `/api/me`, so it no longer queues behind another tab's reports:
with three month-long Sales loads in flight, Home's first byte went from 11.8 s to 0.06 s,
and a signed-out redirect from 2.7 s to 0.06 s. The data cap stays at 4: streaming means a
queued call delays only its own slot, and at most 6 connections from `web/` leave Java's
pool of 10 room for ingestion and the classic app. Raise the data lane only together with
Java's pool.

### Client JavaScript

- Charts load through `components/charts/lazy-charts.tsx` (`next/dynamic`, `ssr: false`).
  Recharts never rendered on the server (it needs a measured width), so nothing visible
  changes; each chart sits in a fixed-height card, so loading causes no layout shift.
- The Ask panel loads its conversation (zod schemas and the answer widget's charts) when
  it opens, and the answer stream client when a question is sent.
- The date-range picker loads its calendar and locale (`react-day-picker`, `date-fns`)
  when it opens.
- The app uses system fonts, so there is no font download.

## Results

Local production build against a fake backend that serves the demo data with latency
(weekly report 3 s, others 0.3 to 1 s, `/api/me` 50 ms), median of 3:

| Page | First byte before → after | Complete before → after | Backend calls before → after |
|---|---:|---:|---:|
| Home, this week | 4.49 s → 0.08 s | 4.49 s → 3.03 s | 12 → 10 |
| Home, last week | 3.69 s → 0.07 s | 3.69 s → 3.02 s | 10 → 8 |
| Sales, this week | 4.48 s → 0.06 s | 4.48 s → 4.05 s | 17 → 17 |
| Labour, this week | 2.46 s → 0.07 s | 2.47 s → 2.47 s | 10 → 10 |

Initial JavaScript (gzip): Home 494 → 316 KB, Sales 505 → 323 KB, Plan › Targets
511 → 331 KB. Cumulative layout shift on Home stayed 0.

Loader output was compared before and after for Home, Sales, Labour, Stock, Cash, Guests,
Targets and Forecast over 4 dates, 10 periods and 3 scopes on the demo data: identical.

## Consequences

- A page answers with `200` once streaming starts; only the auth redirect happens before.
- Area pages could stream per slot later by returning section promises from their loaders,
  as Home does.
- Completion time is now bounded by the backend and the data lane, not by rendering.

## Sections may show different moments; the page says so

Decided 2026-12-18. Each streamed section reads its own database snapshot, so a section
can reflect a source load that happened after the completeness note was read. We keep
the streaming instead of one single-snapshot Home endpoint, which would make every
section wait for the slowest one. Each response carries a `dataAsOf`: the oldest latest
successful load among the sources it reads, because a section is only as current as its
stalest source. The completeness note shows that time, and a section
whose `dataAsOf` is later than the note's is marked as newer. "Updated HH:mm" stops
showing render time.
