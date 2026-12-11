# OpenTable daily sync, uncaptured reservation outcomes and adopted recency

Evidence: `docs/operations/data-pipeline-map.md` defects 2 and 9 (with the §5.1 corrections).
OpenTable was last captured on 2 Dec 2026 01:53 UTC. From then on, every later trading day reported
covers 0 and attended 0, while 157 bookings for 1,675 covers stayed in `BOOKED`. No STALE warning
appeared anywhere, because `TrustService` never produced STALE.

Owner decision, 11 December 2026: OpenTable syncs once a day using the saved sign-in. When the
session has expired, record "sign-in needed" for review, and report reservations for dates after
the last successful capture as missing, not 0. There is no keep-alive. Staleness thresholds are
36 hours for OpenTable and 3 hours for Tanda.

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
- `OPENTABLE_SIGN_IN_NEEDED` is a NEEDS_REVIEW note in the owner's taxonomy. It is only a note once
  `IngestionFailure.NOTE_TYPES` lists it. Until then the run ends FAILED, which is visible but
  overstates the problem. Either way, the run is never `SUCCESS`, so it never counts as a capture.

## Uncaptured outcomes are missing

- A trading day's outcomes are settled once a successful capture **started on a later venue date**.
  Outcomes are covers, attended, no-shows, walk-ins and the ratios built on them. A successful
  capture is an `OPENTABLE` run with status `SUCCESS` from `opentable-api` or the reservations CSV
  drop (`opentable-reservations`). This is stricter than "dates after the capture date": a capture
  taken during a day only sees the guests seated so far. Under the looser rule, the 05:30 sync would
  report today as 0 all day, which is the dashboard's misleading 0.
- The rule is applied when the data is read, in `ResolvedReservationQuery`, and not stored in
  `resolved_reservation_day`. Each later capture settles earlier days without re-projecting them.
  The projection stays disposable.
- On an unsettled day the outcome fields are null. Bookings, cancellations, booked covers and
  expected bookings stay as captured. The outcome metrics treat these days as not received. A
  `(day, period)` with a manual covers override keeps its covers. Covers comparisons over a period
  that includes unsettled days are refused.
- With no successful capture at all, nothing is settled.

## Adopted recency

`docs/decisions/0003-backend-comment-decisions.md` recorded recency policies as unadopted. The
owner has now adopted two of them. `TrustService` reports STALE when the last successful capture is
older than:

| Domain | Source | Max age |
|---|---|---|
| `resolved_reservation_day` | `OPENTABLE` (`opentable-api`, `opentable-reservations`) | 36 h |
| `resolved_labour_day` | `TANDA` (any connector) | 3 h |

A connector whose latest run FAILED or PARTIAL still reports SOURCE_FAILURE first. With no
successful capture at all, the domain is STALE. All other domains keep UNKNOWN until the owner
adopts a policy for them. These two thresholds live in code, not in `app.freshness.thresholds`,
because they are owner decisions and not tuning. The reported threshold is the adopted value.

Shortcut: a PARTIAL OpenTable run that did fetch every reservation window still does not count as
a capture. Count it only if reservation-scope success becomes recorded separately from reviews and
menus.
