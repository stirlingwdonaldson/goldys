# Recovery-specific backup readiness — Lightspeed MISSING only

Assessment date: 2 December 2026. This review reads committed documentation and code
only. It does not establish the VM's currently installed backup configuration or the
existence, freshness or recoverability of a backup. No environment/credential files,
private backup contents, production tools, database, source system or services were
accessed. No backup, restore or recovery operation was performed.

## Existing documented arrangements

| Evidence | What it establishes | What it does not establish |
| --- | --- | --- |
| [Production Compose](../../../docker-compose.prod.yml) | PostgreSQL 16 uses the named `goldys_pg_data` volume. | A persistent volume is not a backup. No backup service or scheduled backup job appears in this committed Compose file. Live volume/service state was not inspected. |
| [Data-correctness runbook, sections 3–4](../../operations/data-correctness-release-2026-10-16.md#3-approved-maintenance-window-quiesce-and-back-up) | An existing operator procedure stops frontend/backend after an approved maintenance window, takes a custom-format `pg_dump`, records SHA-256 and an archive listing, and requires an isolated PostgreSQL 16 restore plus backend/projection checks. It requires protected off-repository storage, an approved off-VM copy and retention. | The runbook explicitly describes commands rather than performed operations. It proves no current backup, schedule, successful run, off-VM copy, restore duration or retention policy. Its V82/V98 migration context is historical. |
| [Sale-costing rollout](../../operations/sale-costing-rollout.md) | Reuses the quiesced dump/hash/archive-list pattern and existing deployment runbook. | Archive listing is not restore evidence, and this is not a scheduled backup implementation. |
| [Historical release preflight](../../../ops/releases/2026-10-16-data-correctness/preflight.py) | Contains bounded read-only migration/count screening for that release. | Its CLI accepts only V82/V98. It is not current-schema restore acceptance, full-field equivalence or Lightspeed receipt verification; do not execute it unchanged against today's schema. |
| [Pi preview evidence](../../operations/pi-preview-evidence-2026-11-16.md) | Records an isolated synthetic database restore and matching file/native-snapshot hashes/request totals. | Explicitly not production backup/hold policy or evidence that the current production database is recoverable. |
| [Lightspeed rehearsal](../../../ops/audits/lightspeed-rehearsal-20261202/README.md) | Local receipt/compensation and full forward rehearsal evidence exists. | The private baseline fixture lacked historical raw originals and used a `NOT VALID` foreign-key accommodation. This is not a production-backup restore test; never reproduce that accommodation in production. Full-population compensation duration is unmeasured. |

No dedicated database backup workflow/script/timer was found in the inspected
committed `ops/`, `.github/` or Compose configuration. This finding does not mean
host-level or provider backups are absent. The documented backup output is
`$HOME/goldys-backups/<release>-<UTC timestamp>/database.dump`, with sibling hash,
archive-list and evidence files. The host account and actual locations must be
confirmed from nonsecret metadata rather than inferred from documentation.

## Data that must be consistent

The [raw-record entity](../../../backend/src/main/java/com/goldys/platform/ingestion/RawRecord.java)
and [ingestion migration](../../../backend/src/main/resources/db/migration/V2__ingestion_ledger.sql)
store authoritative original bytes, SHA-256, byte length, source/fetcher identity
and ingestion linkage in PostgreSQL `raw_record`; the database prevents raw-record
updates/deletes. A complete database dump therefore carries raw ledger bytes with
canonical facts, bitemporal history, ingestion evidence and resolved state in one
database snapshot. A canonical-table-only export is insufficient.

The [receipt verifier](../../../backend/src/main/java/com/goldys/platform/connectors/lightspeed/LightspeedHistoryEvidence.java)
binds CSV raw ID/hash → operation plan raw ID/hash → approved preview and baseline
hashes → committed batch receipt → exact before/after versions and identities.
Receipt payloads are immutable raw records, not a separate backup directory. For
MISSING, the receipt requires an absent before-version and at most 25 produced
facts. A recovery checkpoint must preserve those relations and any compensation
intent/result evidence already present; a CSV alone cannot authorize withdrawal.

Retain the thirteen original files, approved packet/plans and browser journals in
the existing approved private evidence location, recording their hashes and the
database checkpoint they accompany. Originals not yet applied are not guaranteed
to be present in a pre-operation dump. Journals are useful for unknown-response
discovery but are not authoritative commit receipts. No browser cookies/session
profile or credentials belong in the review packet. Broader whole-service storage
recovery is outside this missing-only validation.

## Smallest proposed validation — separate authorization required

1. **Inventory the existing arrangement first.** Name the responsible operator,
   actual backup mechanism/path, latest successful checkpoint's capture/start/end
   times, size, hash record and exit status, off-VM copy/retention/access controls,
   and the latest isolated restore evidence. Keep artifact contents private. Record
   unknowns explicitly. If a suitable recoverable checkpoint already exists, reuse
   its approved procedure; do not introduce a second backup system for this task.
2. **Agree the checkpoint and recovery objective.** Bind one complete PostgreSQL 16
   checkpoint to the current deployed binary/schema and fresh approved baseline.
   A logical dump is snapshot-consistent, but a separately captured baseline at
   another instant can differ. If the existing quiesced procedure is chosen, obtain
   exact maintenance/backup approval, account for every writer and delivery retry/
   buffering, then capture baseline and checkpoint within the same controlled
   boundary. If an online checkpoint is chosen instead, prove its snapshot/time
   relation and explicitly account for concurrent writes. Do not infer either
   choice or permission to stop ingestion from this review.
3. **Check the actual artifact before restore.** Verify recorded dump SHA-256 and
   nonzero size, protected storage, available space and successful archive listing.
   Confirm full database scope, PostgreSQL compatibility, schema/migration boundary
   and the role/extension prerequisites needed for a real restore. Capture a
   bounded comparison manifest at the same checkpoint: canonical current/history
   controls, raw/ingestion controls, recovery-plan/receipt membership and affected
   reporting controls. Counts alone are screening, not content proof.
4. **Restore only into a disposable isolated target.** With separate approval to
   read/use the private artifact, reuse the existing network-isolated PostgreSQL 16
   pattern: unique target, no production volume/mount/credentials or published
   ports, no connector/provider access. Require restore exit success, exact
   schema/migration checks and normal constraints/triggers; do not disable raw
   integrity or foreign keys to make a test pass. If application rebuild/smoke is
   needed, explicitly disable schedulers, replay/backfills and external dispatch;
   no production Compose operation is part of this rehearsal.
5. **Verify recovery content in that target.** Compare the checkpoint's full-field
   deterministic digests and counts for the approved Lightspeed identities and
   their complete histories, including nulls, valid/system times and raw IDs.
   Check no duplicate current identities or orphan canonical/raw/run/stage links.
   On the bounded recovery evidence population, recompute each raw payload SHA-256
   and byte length; validate every selected CSV/plan/batch binding and exact
   committed membership, including incomplete/unknown operations rather than only
   successful/latest plans. Exercise the existing strict verifier on representative
   receipts where present. Sample at least an original CSV, a plan and a batch
   receipt, plus a retained pre-existing fact, an inserted MISSING fact and an
   interrupted/partial operation if the checkpoint contains them. Explicitly mark
   absent categories as not yet testable. Keep row-level evidence private and
   publish aggregate hashes/results only.
6. **Check usability and record timing.** Verify selected current and historical
   as-of reads and affected resolved sale-line/day/product controls; if rebuilding
   projections, wait for actual completion and compare against the checkpoint's
   expected results. Preserve unrelated payment/headline controls. Record artifact
   retrieval/hash time, restore time, schema/content checks, optional rebuild time,
   total elapsed time, hardware/size and failures. These observed durations support
   an RTO decision; the 14-minute forward recovery rehearsal is not restore RTO.

A pre-operation checkpoint cannot contain future recovery receipts. Before apply,
prove baseline restore and existing evidence integrity. During/after any separately
approved apply, preserve all committed receipt IDs and journals at the agreed
checkpoint frequency; verify newly created receipt bindings and exact membership
against the fresh baseline plus approved inserts. Do not claim a pre-operation
restore rehearsal proves preservation of post-checkpoint writes.

## Recovery decision and limits

The operator/owner must explicitly accept numeric **RPO** (maximum lost interval/
writes), numeric **RTO** (maximum time to usable verified reporting), checkpoint
age/frequency, storage/access/retention, named incident authority and recovery
method. No acceptable values are established here. Record actual capture/snapshot
times; a directory modification time or successful timer alone is not a database
checkpoint or recoverability proof.

For a bad missing-only insertion, prefer the existing separately approved,
receipt-bound compensation process after fresh previews: it closes only the exact
produced version and preserves original bytes/history. Concurrent successors hold
the whole batch. Unknown HTTP outcomes require server-completion and all-receipt
discovery before retry. Whole-database restore is a separate incident decision:
it would lose legitimate post-checkpoint writes across other domains. Preserve
failed-state evidence and require explicit restore/data-loss approval. Never drop
production volumes or restore automatically on a failed apply.

**Readiness remains unproven from committed material.** The smallest next step is
to confirm existing nonsecret backup metadata, then seek approval only for the
specific missing checkpoint/isolated validation steps. No new backup platform,
infrastructure overhaul, source fetch, correction mode or production mutation is
proposed.

## Safe metadata follow-up for the coordinator

These are discovery suggestions, not operations performed by this reviewer:

- Confirm the documented `$HOME/goldys-backups` root through operator-provided path
  or directory metadata only; `/home/stiring/goldys-backups` is a candidate based
  on the workspace account context, not an established deployed path. Record
  directory/file type, owner, permissions, size and timestamps, without reading
  dump/archive/evidence contents or displaying arbitrary private filenames.
- Request only names/state/last-run/result for matching backup services/timers or
  an existing backup job's nonsecret status. No backup unit name is established in
  committed source. Do not print unit bodies, command lines, environment, crontab
  contents, provider credentials or Docker inspect environment/configuration.
- Have the operator identify the actual configured script path, backup scope,
  destination/off-VM protection and latest restore report. Inspect a script only
  after confirming it is nonsecret and within the authorized read scope. Existence
  or schedule metadata alone must remain labelled separately from successful
  artifact, isolated restore and RPO/RTO acceptance evidence.

Skipped/not checked: live backup installation/status/artifacts, backup contents,
production reads or previews, backup creation, restoration, source retrieval,
compensation, heavy tests and infrastructure changes. Material risk: no current
recoverable checkpoint or approved loss/time objective has been proven here.
