# Recovery-specific backup readiness — Lightspeed MISSING only

Assessment updated: 2 December 2026. Initial work read committed documentation/code;
later user authorization covered a recovery-specific checkpoint and isolated restore.
This independent reviewer then inspected the coordinator's scripts, authorized
schema-only diff, retained aggregate controls/results and public packet. No direct
production calls, environment/credential reads, dump/payload reads, source retrieval
or backup/restore execution were performed by this reviewer. The coordinator owns
execution. The final evidence below supersedes earlier unproven-readiness statements
only within its explicitly verified scope.

## Final evidence assessment

**The specific checkpoint passed isolated data/schema restore validation.** This
closes the absence of a demonstrated restore for that artifact; it does not
establish a scheduled backup service, full application recovery or permission to
apply Lightspeed history or restore production.

The [aggregate restore result](isolated-restore-summary.json),
[preparation update](recovery-preparation-update.md) and
[approval packet](missing-only-approval-packet.json) agree with the retained private
capture/control/result records:

- Exported `REPEATABLE READ READ ONLY` snapshot:
  `2026-12-02T07:21:41.936414+00:00` (18:21:41 Melbourne).
- Dump: 1,467,606,117 bytes; SHA-256
  `b8e2ce4d7bcc55d5c3422a2b963ce58ca5b553457ac554e734c70632068bf0eb`.
  Retained same-snapshot controls hash:
  `2d146d005f48cadc4d906487283f26c9f6ef4a5a75d33819975a704116b7d05e`.
- The retained private result's SHA-256 matches the published summary, every
  published result field matches, and both retained final verifier scripts match
  their published hashes. No heavy rerun or dump reread was needed for this review.
- All 115 control records reconcile: counts for 97 base tables, 14 selected
  full-row multiset digests (raw metadata excludes bytes), three schema-control
  groups and one raw-category group. The only control normalization is the fifteen
  independently reviewed literal-array constraint coercions. All 207 captured
  constraints are validated. This is not a full-content digest of every table.
- Complete emitted schema SQL matches after only the sixteen reviewed named
  literal-array rewrites and the separate three exact refresh statements, as
  described below. Ownership/ACL restoration is explicitly excluded.
- Every one of the 76,686 restored raw records had its payload SHA-256 and byte
  length recomputed: zero mismatches. Checked sale→raw and raw→ingestion-run
  orphan counts are zero. Exactly one named append-only guard is enabled for
  normal sessions and its schema matches the checkpoint.
- All three named restored materialized views are populated and equal their
  defining queries as multisets, with zero extra/missing rows in both directions.
  This proves those restored derivations; no application projection rebuild was
  run or inferred.
- All thirteen retained-original membership scope hashes/counts match the
  restored checkpoint and approval packet: 369,517 provisional absent identities
  and 41,743 retained identities. These remain proposed membership, not
  authenticated server previews or an approved insertion population.

The exact existing PostgreSQL image, network-none target and resource limits are
recorded in the result; the coordinator observed the disposable container stopped
after validation. This reviewer checked retained evidence, not live container
state. Database encoding/locale/provider/version metadata matches a separately
timed production metadata observation. Sequence counter values are retained by
`pg_dump` but are nontransactional and were not asserted as same-snapshot controls.

Capture elapsed 413.23 seconds. Resumed validation elapsed 856.13 seconds. The
original restore timer was not persisted before verification stopped, so restore
duration remains null; neither duration establishes an end-to-end RTO. Failed
attempts and the original schema diff remain retained rather than ignored.

Material limitations remain: no application boot, authenticated HTTP smoke,
application projection rebuild, production owner/ACL replacement, off-VM copy,
accepted retention/ownership policy, numeric RPO/RTO or acceptable checkpoint age.
There were zero new-format recovery receipts; strict receipt-graph verification
was therefore not exercised and must cover future receipts after any separately
authorized execution. Legitimate post-snapshot writes are outside this checkpoint.
The packet correctly retains missing-only apply/compensation authorization and
all thirteen approved preview digests as null. Fresh previews, runtime limits,
external controls and explicit operation approval remain separate holds.

The sections below preserve the initial assessment and subsequent script review
so the basis and limits of this result remain inspectable.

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

## Initial proposed validation

The initial proposal below preceded the user's later authorization of a
recovery-specific backup and isolated restore. The online design review at the
end records that narrower implementation boundary; production restore, recovery,
deployment and source retrieval remain outside it.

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

## Online snapshot design review — updated authorization

The user subsequently authorized a recovery-specific backup and isolated restore
validation. This reviewer still performs no production/tool operation; the
coordinator owns execution and its evidence. An online, single-database logical
dump is suitable for a recovery checkpoint without stopping application writers.
It does not include cluster roles or post-snapshot writes. PostgreSQL 16 documents
[online dumps and `--snapshot`](https://www.postgresql.org/docs/16/app-pgdump.html),
[snapshot lifetime](https://www.postgresql.org/docs/16/functions-admin.html#FUNCTIONS-SNAPSHOT-SYNCHRONIZATION)
and [snapshot-import ordering](https://www.postgresql.org/docs/16/sql-set-transaction.html).

Necessary script checks before execution:

- Pin production access to the already established local-socket database/user,
  explicit database `goldys`, user `goldys`, and no-password/noninteractive mode.
  Use `psql -X -v ON_ERROR_STOP=1`; never read/source credentials or interpolate
  user-controlled SQL. Every production session must force
  `default_transaction_read_only=on` and use read-only transactions. Pin UTC,
  DateStyle/IntervalStyle and float formatting for deterministic digests.
- Start a long-lived `REPEATABLE READ READ ONLY` exporter, emit the snapshot ID
  and capture metadata, and keep its input/session open through dump and controls.
  Validate the returned snapshot identifier before SQL/shell use. Import it in
  every control transaction before its first query. End exporter with `ROLLBACK`
  in a `finally` path on success, exception, timeout or interruption. Its finite
  idle-in-transaction timeout must exceed the total allowed capture duration;
  reusing the ordinary audit helper's 15-second idle limit would lose the export.
- Use a full, serial custom-format dump, with no table/schema exclusions or
  `--no-sync`; cap initial lock acquisition with `--lock-wait-timeout=1s` and total
  elapsed capture time externally. Do not assume `PGOPTIONS statement_timeout`
  alone bounds `pg_dump`, which establishes its own session settings. Verify the
  timeout mechanism terminates the actual database client/session, not merely
  a local Docker CLI process. Do not increase failed bounds silently.
- Create a new non-symlink private directory on approved real disk, mode `0700`
  and umask `077`, under `/srv/ai/projects/goldys`; reject existing targets and
  tmpfs. Check space for dump, restored data/indexes/WAL and retained evidence
  plus a production reserve before beginning and while running. Keep stderr,
  SQL outputs and archive listings private. Fsync/hash the completed dump and
  preserve its exact snapshot metadata; a truncated `.partial` must never be
  labelled a successful checkpoint.
- Restore to a uniquely named, prechecked disposable PostgreSQL 16 container
  using the already present immutable image ID. Use `--network none`, no ports,
  no production volume or Docker socket, no production env, an explicit new
  private bind target, finite memory/CPU/PID/log limits and a total restore
  deadline. Use only local bootstrap credentials/trust inside that isolated
  target. No application boot, provider/network work or production Compose is
  needed for this first validation. Stop only this exact rehearsal container
  when finished; preserve artifact/evidence and do not remove production data.
- Restore with `--exit-on-error`, no `--clean` or trigger/constraint suppression.
  An isolated `--no-owner --no-acl` restore is acceptable for content verification
  only when clearly labelled: it does not prove restoration of production role
  ownership, access grants or login policy. Retain those definitions in the dump;
  record prerequisites rather than copying cluster password/role secrets.

Illustrative command shapes for the coordinator's reviewed script, **not commands
executed by this reviewer**; `PROD_CLIENT` means the already approved socket-only
client wrapper and `SNAPSHOT` is a validated exporter response, not arbitrary text:

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT pg_export_snapshot();
-- Keep this exporter transaction open; ROLLBACK after all consumers complete.
```

```text
PROD_CLIENT pg_dump -w -U goldys -d goldys -Fc --snapshot=SNAPSHOT --lock-wait-timeout=1s
```

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET TRANSACTION SNAPSHOT 'VALIDATED_SNAPSHOT';
-- Capture asserted read-only/isolation/time/schema metadata and bounded controls.
ROLLBACK;
```

```text
ISOLATED_CLIENT pg_restore -w -U postgres -d goldys --exit-on-error --no-owner --no-acl DATABASE_DUMP
```

Control/validation acceptance:

1. Exact schema/Flyway migration definitions and checksums, normal enabled raw
   mutation triggers, valid indexes and constraint state must match the intended
   checkpoint; unexpected invalid constraints or disabled triggers hold validation.
   Include full canonical keys and complete current/history row digests, not only
   counts, and include rows with absent values and superseded facts.
2. Capture raw identity/source/fetcher/length/hash/run metadata and ingestion
   lineage consistently; verify byte length/hash for the defined bounded live
   population and the restored evidence. Hash bytes without converting entire
   raw rows to JSON. If complete live payload verification exceeds the agreed
   bound, report the precise checked scope; do not label a sample a full-ledger
   integrity check. Chunk/deterministically order digest controls rather than
   accumulating whole-table payloads or an unbounded `string_agg` in memory.
3. Verify operation/CSV/receipt and before/after memberships, all matching plans
   including interrupted/partial operations, and no orphan/duplicate identities.
   Record an explicitly empty recovery-receipt population if this checkpoint
   predates the first operation; it cannot validate future committed receipts.
4. Compare resolved tables/views and affected daily/product/payment controls to
   canonical truth at the checkpoint. Materialized views may be refreshed during
   restore, so asynchronous live lag can yield different materialized contents:
   distinguish that recomputation from canonical-data corruption. Sequence values
   are not governed by the same MVCC snapshot; record rather than falsely require
   exact sequence-value agreement across concurrent captures.
5. Record actual capture/restore/control timing, dump size/hash, target image and
   resource limits, failed/unchecked checks, and exact post-snapshot loss boundary.
   Do not infer off-VM protection, acceptable RPO/RTO or production-restore approval
   from one successful local rehearsal.

Suggested starting bounds for coordinator review: one serial dump, no parallel
control queries, one-second production lock acquisition, at most 30 seconds per
control statement, finite 15-minute capture ceiling, `work_mem=16MB` and
`max_parallel_workers_per_gather=0` for controls; isolated restore at most two CPUs
and a finite memory cap chosen from measured free resources. These are conservative
review inputs, not measurements or permission to consume unavailable capacity.
Holding the export delays vacuum cleanup, and dump locks can queue DDL; stop on
resource pressure, timeouts, writer/DDL impact or unexpected workload.

The production user-visible application may remain online. Online dumping uses
transient read-only sessions/locks and resources; “no production change” here means
no data/configuration/service mutation, not zero operational load.

### Exact script review

The coordinator supplied temporary `capture.py` and `restore.py` scripts under
`/tmp/goldys-recovery-validation-20261202`; this reviewer read them without
execution. Capture revisions addressed remote control-query timeouts (the timeout
must wrap in-container `psql`), explicit Unix socket/no-password selection and
host-file durability. The coordinator reported that the first capture stopped
before `pg_dump` when multiline composite `json_agg` output broke the line-oriented
parser; the exporter rolled back and no checkpoint was accepted. Use single-line
JSONB output and a new destination; retain the failed attempt.

The reviewed restore script pins an existing immutable PostgreSQL image, a new
bind directory/container, network isolation, two-GiB memory/one-CPU limits,
no ownership/ACL replacement, and no application boot. Before execution/acceptance,
the reviewer identified these narrow corrections:

- Monitor free disk throughout restore/validation and stop only the new target
  before violating an explicit production reserve; a starting ten-GiB check does
  not cap restored data/index/WAL growth on the shared filesystem.
- Point both scripts to the successful unique capture and use JSONB output for
  composite control results consistently.
- If the checkpoint has no new recovery receipts, assert that count is zero and
  label receipt-graph verification not exercised. A nonzero category count needs
  strict binding checks; counting categories is not graph verification.
- Require the named `raw_record_append_only` trigger enabled for normal sessions
  (not only replicas), with its expected UPDATE/DELETE guard, or prove its
  rejection behavior on the isolated target.

The restore script parsed successfully in a static Python AST check. This review
subsequently confirmed all four revisions in the exact script: the `0725` target,
JSONB results, a two-second monitor stopping only the new container below a six-GiB
free-space reserve, the exact named guard enabled `O`/`A`, and a required zero
new-format receipt count with explicit graph-not-exercised qualification. No
remaining execution blocker was identified for that isolated restore. This does
not attest that it was executed, that a checkpoint exists or that a restore
passed; coordinator-owned observed evidence must supply those results. Schema
column/constraint/trigger parity is a qualified structural check; broader
object-definition/owner/ACL equivalence is not inferred.

### Independent review of restored-schema differences

The coordinator subsequently reported a completed `pg_restore` (exit zero) and
then a failed schema-extraction invocation missing `--file=-`; the target stopped
in `finally`. A resumed validation fixed that invocation and preserved failed
outputs. Exact schema comparison then correctly held on deparser differences.
At the coordinator's explicit request this reviewer read only the schema-only
private diff, with no table data or backup contents.

The entire diff consisted of fifteen named CHECK definitions and the
`workspace_one_active_job` partial unique-index predicate distributing an
unlimited `character varying[]`→`text[]` cast over the same uppercase/underscore
nonnull literal elements, in the same order; plus exactly these three archive
refresh statements absent from target `pg_dump --schema-only` output:

```sql
REFRESH MATERIALIZED VIEW public.resolved_receipt_mapping_claim;
REFRESH MATERIALIZED VIEW public.resolved_receipt_mapping;
REFRESH MATERIALIZED VIEW public.resolved_sale_transaction;
```

The literal-array forms are equivalent: PostgreSQL documents `text`/`varchar`
[binary compatibility](https://www.postgresql.org/docs/16/typeconv-func.html).
A local self-check, without database access, used this strict source-form regex:

```text
\(ARRAY\[((?:'[A-Z_]+'::character varying)(?:, '[A-Z_]+'::character varying)*)\]\)::text\[\]
```

Wrapping each captured literal term as `(term)::text` matched all sixteen actual
target lines exactly; removing only the three exact refresh lines left zero
residual diff. Acceptance must whitelist the reviewed named objects, require the
exact sixteen schema rewrites/fifteen constraint-control rewrites, preserve all
other text and retain raw SQL/control JSON/failing diff. Generic cast/parenthesis
stripping would be inappropriate.

The three refresh lines may be handled separately only with explicit evidence
that those exact restored materialized views are populated and equal their
defining SELECT results (`EXCEPT ALL` in both directions, isolated read-only
bounded statements, in dependency order). This comparison must use restored
canonical truth, not assume live asynchronous projections had no lag.
[PostgreSQL's catalog](https://www.postgresql.org/docs/16/catalog-pg-class.html)
identifies populated materialized views with `relispopulated`. This reviewer has
not executed or observed those comparisons; no final restore acceptance is
inferred from the equivalence review alone.
