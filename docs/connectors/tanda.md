# Tanda connection and validation

Owner direction, 26 November 2026: Tanda replaces Deputy. No new Deputy ingest is
accepted (the old webhook returns 410). Retained historical evidence is unchanged.

## Implemented reporting

The GET-only `tanda-api` connector retains source bytes through `ConnectorRunner`,
then proves the bounded request/page capture before publishing canonical roster and
worked-shift observations. The labour projector supplies semantic reporting and the
Staff & labour page, including daily Tanda team figures and the next 14 days of rosters.
The page preserves the native teams; FOH/BOH % group them by the owner mapping of 11 December 2026
([decision](../decisions/2026-12-11-tanda-labour.md)).

Real-account access was validated on 26 November 2026. A representative capture
contained 223 roster observations and 6 unique shifts inside the validation window:
229/229 mapped, including 3 shifts with unknown worked hours. Repeated pay-period
responses were deduplicated by shift ID. A subsequent full-window probe (28 October–10 December) retained 42 pages and
validated 239/239 observations: 223 rosters and 16 worked-shift records. The sanitised regression fixture retains
paid/unpaid breaks, open shifts, zero costs and pagination. These are recorded source
observations, not acceptance of complete payroll or weekly reporting totals.

The [public OpenAPI](https://my.tanda.co/api/v2/openapi) defines a maximum seven-day
difference for schedule date filters. Capture uses non-overlapping seven-calendar-day
windows; the original wide request returned HTTP 400 against the real account.

Since 22 December 2026 each published capture also stores every shift and rostered shift with
its person, start, finish and breaks, including shifts awaiting approval. Owners see them on the
Labour page
([decision](../decisions/2026-12-22-named-staff-shifts.md)). `include_names` comes from the
public OpenAPI and has not been checked against the real account.

## Secure token entry

Run interactively on the backend host, as the account that will own the mounted secret:

```sh
python3 ops/tanda-token.py ~/.config/goldys-secrets/tanda-token
```

The prompt hides input. The script creates a 0700 directory and a 0600 file outside
this checkout, refuses unsafe directories and existing destinations, and never
prints the token. It does not encrypt the file: protection is operating-system
permissions and the host's disk protections. Use a new filename for rotation.
Do not put the token in chat, command arguments, source control or browser storage.
The agent must not read this file after entry.

Deployment configuration must mount this file read-only into the backend container
and set `TANDA_TOKEN_FILE` to its **container-visible** path. The backend process
must own/read the 0600 file. Only the path goes into configuration. This change
does not edit or operate production Compose; deployment needs separate approval.
Once configured, open Data health → Tanda → Run now. A restart is needed if changing
the configured path, but replacing a token at the same path is read on the next run.

## Capture contract and limits

- Fixed HTTPS origin, bearer header, GET only, no redirects, connection/request timeouts.
- Locations; paged teams; schedules including cost
  and award interpretation; leave including inactive staff; timesheets with costs,
  oncosts, award interpretation and variance. Timesheet reads explicitly request
  `skip_status_update=true` to avoid Tanda's incidental status update behaviour.
  Schedules and timesheets request `include_names=true` for the person's name.
- No staff (`users`) request since 11 December 2026: nothing reads it and it carried
  bank, tax and date-of-birth fields. Copies retained before then are unchanged.
- Default window: 30 calendar days ending today in Australia/Melbourne, never starting
  before `TANDA_COVERAGE_START` (default 2026-11-23). Rosters and
  leave also include the next 14 days. While no named shifts are stored, one capture starts at
  the coverage start; if it is held, the next returns to the default window. `TANDA_HISTORY_DAYS` accepts 1–366. This is
  not an all-history backfill, incremental cursor, payroll export or live roster feed.
- Pay-period timesheet envelopes are fetched for each date; repeated envelopes remain
  evidence and must never be added as daily figures. Source IDs/date metadata are retained.
- Pages request 100 records; a short page terminates. Maximum 1,000 pages per endpoint,
  16 MiB per response. Requests paced at 400 ms; a shared-account 429 stops with a
  visible partial/failure, without silently skipping pages or retry storms.
- The receipt accepts at most 10,000 pages. Publication holds before accumulating
  more than 32 MiB of response bytes or 50,000 decoded rows (including repeated
  envelopes and nested shifts). The transaction budget is 60 seconds, individual
  receipt operations 30 seconds, lock waits 5 seconds and publication SQL statements
  30 seconds. Current canonical reads also cap the affected window plus moved IDs at 50,000 facts.
  Each date projection query independently holds above 50,000 current facts across
  all sources, including moved-from dates outside the new window; it never truncates.
  Bounds can hold a legitimate large history window; split/review that
  scope rather than treating an oversized window as empty or complete.
- Raw bytes are persisted before array-shape inspection. Each record retains endpoint,
  query dates and page as source reference. Errors omit source bodies and credentials.
- Manual capture remains available. Startup and hourly refresh (`0 15 * * * *`) are on
  by default since 11 December 2026; `TANDA_SYNC_ENABLED=false` turns them off. The
  runner prevents overlapping runs.

## Rollout and rollback

V125 permits unknown hours and records the observation measure. After importing Tanda,
older binaries with the combined-only labour projector cannot safely rebuild these facts.
Keep the new projector when disabling sync (`TANDA_SYNC_ENABLED=false`); do not roll back
to the previous backend image after canonical publication. Refresh begins only after
startup projection rebuilding completes. A failed source capture leaves published data intact.

V128 is additive and does not rewrite old rows, but older binaries bypass its
publication guard. Disable sync before rollout/rollback; keep the guarded binary
and set `TANDA_PUBLICATION_ENABLED=false` to retain new raw captures while stopping
publication. Disabling publication is visible as a held/failed run, not a successful
refresh. No startup/history replay or legacy revision bootstrap is installed.

Receipt-scoped compensation is a later explicitly approved operation, not an
implemented command: freeze publication, select an exact published receipt and its
canonical member IDs, verify no successors depend on them, compare full prior/current
facts and money, then create validated bitemporal successor corrections and reproject
all old/new dates in one transaction. Keep raw bytes, page/member receipts and old
canonical versions; never reopen/silently mutate history or delete evidence. Concurrent
successors, missing priors and ambiguous legacy state stop compensation. Rehearse on
a disposable database and obtain exact production approval first.

## Identity, hours and qualifications

- `tanda:schedule:<id>` and `tanda:shift:<id>` are independent source-qualified
  identities. Repeated pay-period envelopes select the latest shift observation.
- Roster dates use the configured venue zone; worked shifts use Tanda's explicit date.
  Paid breaks remain in worked hours; unpaid breaks are subtracted once. Open or
  missing endpoints yield unknown hours and cost, never zero. Source `cost` is used,
  not `cost_with_oncosts`; super and other oncosts stay excluded. Source cost arrives
  at full floating precision and is rounded half-up to the canonical `numeric(14,4)`
  scale during mapping, so an unchanged re-observation equals its stored fact. Before
  12 December 2026 unrounded costs made every re-capture an equal-revision conflict.
- Native team names come from Tanda team IDs. Unknown teams and multi-location accounts
  fail validation instead of guessing scope. Native team IDs are retained separately
  from display labels; a rename requires a newer observed team update timestamp.
  Colliding native team labels hold publication because the reporting key uses labels.
  The guard checks incoming labels and native team IDs against current facts across
  **all dates**, with a 1,000 metadata-tuple bound. Matching unknown legacy identities,
  reused foreign-team labels, stale team timestamps and equal conflicting metadata
  hold, including new shift IDs in disjoint windows. Historical names can conservatively
  hold until reporting keys carry native IDs; old facts are not relabelled.
- Each fact references its retained raw page. V128 adds durable capture, page and
  published-member receipts. Publication reconstructs facts from the stored bytes,
  validates hashes, source/run identity, exact request dates, contiguous page numbers
  and terminal short pages, and commits facts, membership and old/new-date projections
  atomically. Every raw page's immutable `fetched_at` must be at or after the durable
  capture start, checked during retention and publication; unused legacy pages cannot
  be relabelled as a new capture. Request completion establishes transport evidence only.
- **Cost-only corrections (16 December 2026):** Tanda recalculates shift and roster
  `cost` (wage or award changes) without bumping `updated_at`. At an equal revision, a
  fact that differs from the published one **only in cost** publishes as a correction:
  the old version is superseded and the new cost recorded, so both stay in the
  bitemporal history. Any other difference at an equal revision is still a conflict.
  ([decision](../decisions/2026-12-16-tanda-cost-corrections.md))
- **Operational consequence:** an empty result, missing timestamp, stale revision or
  non-cost equal-revision conflict holds the **entire capture**. The previous published figures
  remain visible; new valid corrections in that held capture also wait. Raw pages survive
  and the runner records a visible failed/partial ingestion with `TANDA_PUBLICATION_HELD`.
- **Withdrawal (11 December 2026):** a prior fact inside the window of a complete,
  verified capture but absent from it is superseded and recorded in
  `tanda_labour_capture_withdrawal`. Source deletions and unpublished rosters therefore
  stop counting on the next capture. Facts outside the
  window are untouched. Numeric `updated_at` orders observations conservatively, without
  claiming a globally monotonic vendor revision guarantee. Equal changed observations are
  rejected, except a cost-only change or any change to a fact still awaiting approval.
  The same rule applies to repeated pay-period envelopes of one capture, where the later
  copy wins and fields that do not feed a fact are ignored.
- Capture generations are allocated durably **before** requests. Retrying a receipt
  reuses its original identity and order. An older generation cannot publish after
  any newer generation, even for a disjoint window: this deliberately conservative
  installation-wide guard also covers moved IDs across date boundaries. Retained
  legacy pages without a capture-start receipt cannot become newly ordered replay.
  The singleton retained location ID binds the installation; this is not independently
  verified vendor account identity. Switching accounts/locations needs a reviewed
  identity migration.
- Present, newer source observations may move dates/teams; both dates reproject.
  Pre-V128 facts (null revisions/native IDs) are an accepted baseline: a verified
  capture supersedes them without manufacturing ordering for the legacy rows. Direct
  Tanda `record` and unreceipted `synchronize` calls reject publication.
- Finished PENDING shifts count as worked and are marked as awaiting approval
  ([decision](../decisions/2026-12-22-tanda-unapproved-shifts.md)). Empty PENDING shifts,
  PENDING leave, shifts still open today, unpublished draft rosters and rosters without a
  start time are not mapped. Any other or missing status/publication/leave field fails
  validation. Paid leave (`leave_request_id`) is a
  `LEAVE` observation with its source cost and no worked hours. Explicit zero costs remain
  qualified; zero cost does not prove payroll completeness. Department-days report known
  totals plus counts of observations with unknown hours or cost, and Tanda facts before the
  coverage start are not projected.

Still outside this delivery: individual payroll/award advice, leave balances,
availability, qualifications and staffing-adequacy recommendations. Weekly reporting
acceptance needs comparison to an independently supplied completed Tanda payroll/week
export, particularly salaried employees with source-reported zero shift cost.
