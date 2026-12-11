# Failure taxonomy, evidence closure and run lifecycle (11 December 2026)

Context: the data pipeline map (`docs/operations/data-pipeline-map.md` on the
`codex/data-pipeline-map` branch, §4 and §5.1) and the owner decisions of 11 December 2026.
This file supersedes the "Hold types are listed in `IngestionFailure.NOTE_TYPES`" note in
[run notes](2026-12-11-run-notes.md).

## One registry

`ingestion/FailureTaxonomy.java` assigns every `ingestion_failure.failure_type` one class:

- `FALSE_FLAG`: the flag does not describe a current data problem.
- `NEEDS_REVIEW`: an owner or engineer decision is needed (holds, unverified coverage).
- `RECOVERABLE`: a recovery path exists (redelivery, next run, retry).
- `NON_RECOVERABLE`: no known recovery path.

Only `RECOVERABLE` and `NON_RECOVERABLE` fail a run. `FALSE_FLAG` and `NEEDS_REVIEW` rows are
always notes; `IngestionFailure` derives `note` from the registry, so a hold type can no
longer fail a run by being missing from a list (defect 25: `CTB_REVENUE_CAPTURE_HELD`,
`TANDA_PUBLICATION_HELD`). V144 reclassifies historical rows of the new note types.

`FailureTaxonomyTest` scans `backend/src/main/java` for failure-shaped string literals in
files that raise failures, and for literals passed to the raising calls. Each must be
classified or listed as not an ingestion failure type. A new type cannot ship unclassified.

Choices that differ from a literal reading of §4, because §4 classified observed rows while the
registry classifies types:

- An unregistered type is `NON_RECOVERABLE`, and so is `UNCLASSIFIED_SOURCE_FAILURE`. An
  unknown cause fails the run rather than being hidden as a note. Open decision.
- `INVOICE_REVISION_WITHHELD` is `NEEDS_REVIEW`. The 924 observed rows are stale (both
  revisions were accepted on 13 Nov), but a new revision hold genuinely needs review.
- `RECEIPT_EVIDENCE_UNVERIFIED` is `FALSE_FLAG` (owner decision, 11 December 2026). The
  three Lightspeed receipt feeds now agree 100% (data pipeline map, integration matrix), so the
  note no longer marks a Lightspeed day as held and no longer blocks a coverage closure. It
  stays a note.
- `SFTP_PROCESSING_INCOMPLETE` is `RECOVERABLE`. The one observed row echoed a child-run
  failure, but the type is also raised when completion or acknowledgement fails and the child
  run records nothing.
- A note row of a failing type is shown as `FALSE_FLAG` for `PROCESSING_*` stage companions
  of a hold (V142) and for `-scope` companion runs; otherwise as `NEEDS_REVIEW` (e.g. the
  OpenTable `CONNECTOR_TRUNCATED` qualification).

## Closing earlier failures

Owner rule: a later run closes an earlier failure only when it published the same bytes, or
fully covered the same source, scope and day. `IncidentClosure` implements both proofs and
records an `ingestion_incident_resolution` row (append-only) with `basis` and `automatic`:

- `BYTE_IDENTITY`: the existing `RECOVERY_PROOF` (one retained payload, identical sha256 and
  bytes, repaired stage succeeded, recovery run clean).
- `COVERAGE`: the failed run belongs to a pull connector (a `SourceConnector`), every failure is
  a transport or lifecycle type (`FailureTaxonomy.coverageClosableTypes`: interrupted, timed
  out, executor rejected, auth/fetch/rate-limit/browser/network), and a later `SUCCESS` run of
  the same source and connector, with the same input watermark, started on the same venue
  (`app.venue.timezone`) calendar day, with no failure, no failed stage and no note other than a
  `FALSE_FLAG` type. A held, withheld, truncated or otherwise `NEEDS_REVIEW` success did not
  publish that day's data, so it cannot cover a gap; unregistered note types block too. A full later run of
  the same connector and watermark re-fetches everything the failed run attempted. Schema,
  truncation and processing failures never close by coverage.

Every `SUCCESS` completion runs both proofs for itself; the automatic byte proof also requires the
same delivery reference, so another file with the same bytes cannot hide an outstanding delivery. Owners can close one run manually with
either proof (`POST /api/connectors/runs/{id}/resolution`), and close every proven historical
failure with `POST /api/connectors/runs/close-proven?dryRun=` through
`ops/recovery/platform-close-proven-failures.sh`. No data changes; a failure without a proof stays
open as a known gap. The November `ctb-invoices` runs close only where the byte proof holds
(measured read-only on 11 Dec: 806 runs on payload 8a7c56bf, being the 344 PARTIAL runs plus
462 SUCCESS hold companions whose `INVOICE_REVISION_WITHHELD` note is settled by the same bytes'
later publication. 0 of the 450 runs on 2a6e7cbd qualify; they stay open behind the identity
hold).

The byte proof first finds the clean single-payload recovery runs, joins failed payloads to
them on fetcher, sha256 and byte length, and compares `payload_bytes` only for those
candidates (`IncidentClosure.recoveryProof`; its subquery holds a CTE, so PostgreSQL plans it
separately and cannot hash every payload). Comparing bytes inside the join detoasted every raw
payload and exceeded the 60 s statement timeout on production data; the unfiltered sweep now
runs in about 0.14 s there (read-only dry run, 11 December 2026).

Shortcut: coverage is "same venue day and same watermark". A later run on another day that
re-fetched the same window does not close the failure; widen it if a connector records its
covered window.

Health counts a failed single-payload run once when a later attempt of the same connector with the
same bytes also failed (previously CTB invoices only). The 10-minute redelivery suppression still
lets a failed payload be retried, because that is how transient processing failures recover.

## Diagnostics (defect 19)

Exception messages can contain payload values or tokens, so they are still never stored (existing
tests pin this). Failure rows now carry the exception class chain, with the
`ConnectorFetchException` failure type at each classified link (`IngestionDiagnostics.cause`), so
a stage or SFTP failure names what failed. SFTP attempts store the same text in
`sftp_delivery_attempt.failure_detail` (V144) and log it; poll failures keep the exception's chain
and frames; a declined PDF enrichment records a classified reason. Full messages remain only in
Sentry's sanitized frames and server logs.

## Run lifecycle

- `IngestionStartupRecovery.closeStuckRuns` closes any run still RUNNING after
  `IngestionService.MAX_RUN_DURATION` every 15 minutes, so a hung push run no longer waits for a
  restart (defect 22). Same two-hour ceiling for every connector.
- V145 gives the runs recorded `SUCCESS` with an unrepaired failed stage (defect 24, 27 Lightspeed
  runs of 10-12 Oct before #295) a `PROCESSING_<stage>_FAILED` failure and PARTIAL/FAILED status.
  Current code already records a failure with every failed stage. Byte-proven ones close through
  the closure script. V145 skips a run stage that already has a `PROCESSING_<stage>_FAILED` row
  (note or not) and any run carrying a `_HELD`/`_WITHHELD` note: V142 deliberately kept the
  8 Nov-7 Dec CTB invoice hold companions as notes on SUCCESS runs, and holds never fail runs.
- CTB outage retry (defect 30) also covers a PARTIAL run whose failures are failed-scope
  `CONNECTOR_FETCH_FAILED`, and "already retried today" comes from `scheduled_admission_event`
  (trigger `RETRY`), so a restart neither repeats nor loses the day's retry; startup reschedules a
  pending one.
