# OpenTable daily sync, uncaptured reservation outcomes and adopted recency

Evidence: `docs/operations/data-pipeline-map.md` defects 2 and 9 (with the §5.1 corrections).
OpenTable was last captured on 2 Dec 2026 01:53 UTC. From then on, every later trading day reported
covers 0 and attended 0, while 157 bookings for 1,675 covers stayed in `BOOKED`. No STALE warning
appeared anywhere, because `TrustService` never produced STALE.

Owner decision, 11 December 2026: OpenTable syncs once a day using the saved sign-in. When the
session has expired, record "sign-in needed" for review, and report reservations for dates after
the last successful capture as missing, not 0. There is no keep-alive. Tanda syncs hourly.

The owner did not set staleness thresholds. The 36 h (OpenTable) and 3 h (Tanda) limits below are
defaults derived from those sync frequencies and are open for owner confirmation.

## Daily sync

- `OpenTableDailySync` runs at `opentable.daily-sync.cron` (default `0 30 5 * * *`, venue time). It
  only exists when `opentable.api-enabled=true`. Set the cron to `-` to turn it off. 05:30 falls after
  the venue closes (01:30 at the latest) and before the day's reporting. In production, a capture
  made the next day held complete outcomes: 1 Dec, captured 2 Dec, showed 115 of 115 booked covers.
- The sync calls `OpenTableSessionService.runScheduled()`. That method opens GuestCenter in the
  sidecar browser without a live view, checks the saved session, and then does one of three things:
  - If the session is valid, it runs the same INCREMENTAL sync as a manual one, then parks the
    browser.
  - If the session has expired, or the sidecar is down, it parks the browser and starts a run
    anyway. The connector then records why the run captured nothing: a run with
    `OPENTABLE_SIGN_IN_NEEDED`, or `CONNECTOR_BROWSER_FAILED` when the sidecar is down. The owner
    sees this in Data health.
  - If an owner is in the middle of signing in, or a sync is already running, it does nothing.
- No keep-alive: the browser is parked after every attempt, exactly as for a manual sync. A daily
  visit only keeps the session alive if OpenTable's own cookies outlast a day. The absolute session
  ceiling is still unobserved (see `docs/connectors/opentable.md`).
- `OPENTABLE_SIGN_IN_NEEDED` is a NEEDS_REVIEW note (`IngestionFailure.NOTE_TYPES`), not a
  failure. The run persists nothing, so it ends `NO_NEW_DATA`: never `SUCCESS`, so never a capture,
  and never FAILED, so Data health does not report a source failure. Once the last capture is more
  than 36 h old, reservations read STALE instead. The note's detail reads "OpenTable sign-in needed".

## Uncaptured outcomes are missing

- A trading day's outcomes are settled only once a successful capture **refetched it after the day
  ended**. Outcomes are covers, attended, no-shows, walk-ins and the ratios built on them. A
  capture is an `OPENTABLE` `opentable-api` run with status `SUCCESS`, started on venue date S. It
  settles the days before S that it refetched: all of them for a FULL run (`input_watermark`
  `FULL`), and from `OpenTableCaptureWindow.incrementalFrom(S + 1)` for an incremental run (the
  half-month start 60 days back; S + 1 because the connector reads "today" just after the run
  starts). The settled days are the union of those spans.
  - A capture taken during a day only sees the guests seated so far, so the capture day itself is
    never settled. Otherwise the 05:30 sync would report today as 0 all day.
  - After a sign-in lapse longer than the incremental window, the first daily sync does not refetch
    the oldest lapse days. They stay missing until a FULL sync (Data health, Sync OpenTable, full).
  - The reservations CSV drop (`opentable-reservations`) settles nothing, and does not count for
    recency: an upload can hold any date range, and its run does not record which.
- The rule is applied when the data is read, in `ResolvedReservationQuery`, and not stored in
  `resolved_reservation_day`. Each later capture settles earlier days without re-projecting them.
  The projection stays disposable.
- On an unsettled day the outcome fields are null. Bookings, cancellations, booked covers and
  expected bookings stay as captured. The outcome metrics treat these days as not received. A
  `(day, period)` with a manual covers override keeps its covers. Covers comparisons over a period
  that includes unsettled days are refused.
- With no successful capture at all, nothing is settled.

## Recency defaults (pending owner confirmation)

`docs/decisions/0003-backend-comment-decisions.md` recorded recency policies as unadopted. The owner
set the sync frequencies (OpenTable daily, Tanda hourly) but not staleness thresholds. These
defaults follow from the frequencies, allowing one missed-run margin, and are open for owner
confirmation. `TrustService` reports STALE when the last successful capture is older than:

| Domain | Source | Max age | Derived from |
|---|---|---|---|
| `resolved_reservation_day` | `OPENTABLE` (`opentable-api`) | 36 h | daily sync + 12 h |
| `resolved_labour_day` | `TANDA` (any connector) | 3 h | hourly sync + 2 h |

A connector whose latest run FAILED or PARTIAL still reports SOURCE_FAILURE first. With no
successful capture at all, the domain is STALE. All other domains keep UNKNOWN. The two values live
in code (`TrustService.SYNC_DERIVED_RECENCY`), not in `app.freshness.thresholds`, because they are
tied to the sync frequency; change both together.

Shortcut: a PARTIAL OpenTable run that did fetch every reservation window still does not count as
a capture. Count it only if reservation-scope success becomes recorded separately from reviews and
menus.

Shortcut: `SourceCaptureService.successfulCaptures` reads every successful `opentable-api` run
(about 365 a year with the daily sync) on each reservation read. Keep only runs that extend
coverage if that grows slow. The incremental window rule lives in `semantic.OpenTableCaptureWindow`
so the connector's pull and the settlement read cannot drift apart.
