# Per-source, per-day data completeness view (11 December 2026)

Context: the data pipeline map (`docs/operations/data-pipeline-map.md` on the
`codex/data-pipeline-map` branch), the owner decisions of 11 December 2026 and the failure
taxonomy ([platform taxonomy](2026-12-11-platform-taxonomy.md)). The owner wanted one page
that shows, for each source and day, what landed, what was published, what is held, what
failed and how to recover it, what is missing, and why.

## Shape

- `GET /api/data-completeness?from=&to=` (default: the last 14 venue days, at most 92, never
  after today). Owner-only resource `connectors.completeness` (V156, `ALL × OWNER`, read).
- `semantic.DataCompletenessQuery` is the read interface. `reconciliation.DataCompletenessQueryImpl`
  counts current canonical facts (reconciliation may read canonical) and takes run activity from
  `ingestion.IngestionDayActivity`. `application.DataCompletenessService` authorizes and
  validates the window. `ArchitectureBoundariesTest` pins the implementation to
  `reconciliation` and keeps the service and controller off canonical, reconciliation and
  ingestion types.
- The frontend shows it first on Data health (`DataCompletenessSection`): a freshness card per
  source, a day × source matrix with a Lightspeed vs CTB column, and a right-hand sheet for one
  source-day (`?completeness=SOURCE:DATE`).

## Two day axes

Raw records carry no business date, and a failed run has no canonical output to date it by. So:

- **Activity** (runs, raw records landed, held notes, open and recovered failures) is counted by
  the venue day (`app.venue.timezone`) on which the run started. Scope companion runs are
  excluded, as in run history.
- **Published** and **missing** use the trading date the data describes: `trading_date`,
  `labour_date`, `invoice_date`, or the venue date of `reservation_at`.

The sheet labels each block with its axis. A failure on a run that fetched yesterday's data
therefore appears on the day the run ran, not on the trading day it was fetching. Shortcut:
the run's watermark or failure scope could date it; upgrade when connectors record a covered
window (same limit as the taxonomy's coverage closure).

## Classification and status

- Failures use `FailureTaxonomy.classify`. Only `RECOVERABLE` and `NON_RECOVERABLE` count as
  failures; a failure whose run has an `ingestion_incident_resolution` row is counted as
  recovered, not open. `NEEDS_REVIEW` rows are shown as held. `FALSE_FLAG` rows are not shown.
- Day status, worst first: `FAILED` (an open failure), `MISSING` (an expected dataset has nothing),
  `NEEDS_REVIEW` (held), `IN_PROGRESS` (today), `COMPLETE`, `EMPTY` (expected and captured but no
  records) and `NOT_EXPECTED`.
- `RECEIPT_EVIDENCE_UNVERIFIED` is `NEEDS_REVIEW`, so most Lightspeed days show as held while it
  stays on every delivery. This is what the taxonomy says, not a display choice.

## What is expected

| Source | Daily datasets | Start | Not expected daily |
|---|---|---|---|
| Lightspeed | daily sales (`LIGHTSPEED` or `LIGHTSPEED_PAYMENTS`), payments, sale items | first published date | — |
| CTB | daily sales | first published date | product sales, invoices |
| Tanda | labour | 23 Nov 2026 (owner decision; earlier $0 setup shifts excluded) | — |
| OpenTable | reservations: missing after the last successful capture (owner decision) | — | — |

Today is never expected. The trading days whose status the owner has not decided (1 Apr, 15 Jun
and 16 Jun) show as missing when nothing was published, which is the safe default.

## Freshness

Each source has a primary connector and cadence: Lightspeed `lightspeed-insights` daily, CTB
`ctb-revenue` daily, Tanda `tanda-api` hourly (owner decision) and OpenTable `opentable-api`
daily. A source is stale after 36 hours (daily) or 3 hours (hourly) without a successful run.
A run counts as successful when it is `SUCCESS` or `NO_NEW_DATA` and carries no sign-in type.
OpenTable shows "sign-in needed" when its latest completed run carries
`OPENTABLE_SIGN_IN_NEEDED` (the OpenTable slice's note) or `CONNECTOR_AUTH_FAILED`.
OpenTable's captured-through date is the venue date of its last successful run. Shortcut: the
cadences live in `DataCompletenessAssembly.SOURCES`; move them to configuration if they start
to vary by environment.

## Daily sales agreement

Lightspeed is authoritative. The view compares current canonical `total_sales` for Lightspeed
(`LIGHTSPEED`, else `LIGHTSPEED_PAYMENTS`) and CTB per trading day. It flags a conflict when the
two differ by more than $50 or 1% of Lightspeed, whichever is greater. When one side has no
value, it shows that source as missing and flags no conflict. The flag is computed here, from
the owner rule, and not read from `resolved_daily_sales.has_conflict`, whose tolerance is
whatever resolution rule is configured. Once the Lightspeed slice's resolver applies the same
rule, the two should agree. If they do not, the resolver is wrong.

## Run history and data health

The frontend now renders the taxonomy fields from the platform-taxonomy slice: `failureClass` on
the data health failure, qualifications, run-history causes, failures, notes and run evidence, and
`closedByRunId` / `closureBasis` as an open or closed gap. The `POST /api/connectors/runs/close-proven`
endpoint has no UI. The owner runs it through `ops/recovery/platform-close-proven-failures.sh`.

## Migration order

V156 is this slice's assigned Flyway version. It is higher than every sibling slice's migration
(V146 daily sales and rf-ctb, V148–V149 Lightspeed identity, V151 Tanda labour, V154 CTB
invoices), and Flyway runs without `outOfOrder`. If V156 reaches a database first, Flyway
refuses to start on those lower versions ("resolved migration not applied"). So this slice
merges and deploys after every V146–V155 slice. If that order cannot hold, renumber V156 to
the next free version above the highest applied one before merging. V156 only inserts a
permission row, so renumbering it is safe until it has been applied. The two V146
migrations clash with each other, and those slices have to sort that out between them.
