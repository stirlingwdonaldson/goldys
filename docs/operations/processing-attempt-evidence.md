# Processing attempt evidence

Owner-only read endpoints retain evidence independently of current queue health.
Retention is indefinite. These reads do not authorize recovery or certify source
completeness. READ on `processing.attempt-evidence` is seeded only for `ALL × OWNER`.

Each request takes UTC `from` and exclusive `cutoff`, at most 31 days apart, and
zero-based `page`. Pages contain at most 100 items and explicit `hasMore`. Continue
until `hasMore=false`; one page is not a complete window total. Oversized requests
fail explicitly.

- `/api/processing-evidence/slots` additionally requires `schedule=CTB_PULL`,
  `CTB_STOCKTAKES`, `TANDA_PULL` or `CTB_SFTP`. It derives cron opportunities from configuration
  observations, including disabled definitions.
- `/api/processing-evidence/admissions` returns cron, startup and manual receipts
  linked to ingestion runs. Overlap links existing work, not a new attempt.
- `/api/processing-evidence/projections` retains dated payment, sale-item,
  deleted-sale, reservation and receipt-evidence attempts after recovery.

## Interpretation

`LAST_OBSERVED_CONFIGURATION` qualifies derived slots. Configuration is observed
at startup or first admission. Before the first observation, history is unknown;
changes during downtime cannot be reconstructed. The last observed setting is
not proof of what ran during an outage.

Spring annotation callbacks carry no scheduled trigger timestamp. A callback is
associated with a cron opportunity in the preceding 60 seconds by callback clock.
That association is inferred. Unmatched callbacks retain null due time.
`NO_OBSERVED_ADMISSION` means no matching receipt by cutoff, not proof of host
availability or a failed start. Disabled definitions do not represent failures.
Ingestion status is observed at query time, not reconstructed as of cutoff.
Startup/manual work has no cron denominator. Do not add SFTP wrapper and child-file
attempts together as independent scheduled jobs.

Projection starts commit separately before publication. A successful outcome
commits with generation acknowledgement. Failed publication rolls back business
writes and records sanitized failure separately. Duplicate/stale selected work
is `NOT_REQUIRED`, not a completed refresh. A start without terminal evidence is
`OUTCOME_UNKNOWN`. Receipt refresh commits before acknowledgement; interruption
in that gap leaves pending work for safe retry without invented success.
`repeated_target` means prior selection of the same kind/date/generation, including
work subsequently found unnecessary. It does not alone establish a failed refresh.

Synchronous projections and full rebuilds are outside this history. Fixed-delay
projection loops have no invented wall-clock opportunity denominator.

## Provenance and limits

Runtime evidence contains embedded revision, nullable dirty state and build
version. Unknown values remain null; a dirty revision does not identify exact
local bytes. The configuration fingerprint hashes only explicit scheduling,
publication and projection-retry properties; absent settings use a default marker.
Schedule definitions also expose enabled state, cron and venue zone. No arbitrary
environment values, source payloads, paths or exception messages are retained.

Database outages may prevent evidence writes. Missing evidence stays unknown;
this history cannot promise a complete execution denominator through database
outages. Historical failures before instrumentation are not backfilled. Existing
raw/run/stage records, readiness checks and source qualifications retain their
own authority. No UI or export accompanies these bounded operational queries.
