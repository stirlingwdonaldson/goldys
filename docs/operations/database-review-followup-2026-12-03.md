# Database review operational follow-up — 3 December 2026

This is a proposed operational handoff, not authorization to run it. The independent
review examined `a4cc8cd43dc9fe7deb96018dc377569969c2e0a8` (PR #313). Its production
observations are attributed evidence; this implementation task has no production
database authorization and has not rechecked them. No credentials, real environment
files, backup contents or source systems were accessed for this follow-up.

## D1: Separate migration ownership from runtime access

Repository evidence: Flyway currently uses the application datasource unless an
operator configures separate credentials. V2 and V129 reject row UPDATE/DELETE on
raw/stage evidence; neither protects TRUNCATE. V88 creates the restricted analytical
role `goldys_ro`, and `QueryExecutor` uses `SET LOCAL ROLE` in its own read-only
transaction. The review observed a superuser application connection. That observation
is not a claim about the current live role.

Proposed rollout, requiring a separately approved operational change:

1. Inventory application SQL, ownership, schema/sequence/function privileges and
   existing memberships in a disposable PostgreSQL 16 database migrated from empty.
   Record which startup work needs DDL versus runtime DML. Check migration-created
   objects and default privileges under the actual migration owner.
2. Define a non-login owner, a separately authenticated migration principal permitted
   to assume that owner, and a runtime login with `NOSUPERUSER NOCREATEDB NOCREATEROLE
   NOREPLICATION NOBYPASSRLS`. Runtime must not own tables/schema, inherit the owner
   or migration role, or have schema CREATE/TRUNCATE privileges. Keep owner credentials
   out of the runtime process. Run migrations as a separate release step; disabling
   application Flyway is safe only after that step and schema validation succeed.
3. Enumerate grants rather than applying blanket table privileges: raw/stage need
   INSERT/SELECT; canonical rows need INSERT/SELECT and the audited supersession
   update; run/failure and ordinary mutable application tables need their established
   lifecycle operations; resolved projections need their existing rebuild operations.
   Inventory sequences and function EXECUTE separately. Preserve the analytical
   role's existing dataset grants and provide only the membership required for
   `SET LOCAL ROLE goldys_ro`; do not broaden its raw access.
4. Test the entire application under the candidate runtime role, including startup,
   ingestion success/failure/retry, canonical correction, rule/override changes,
   rebuilds, saved reports and the analytical executor. Test that runtime DDL,
   TRUNCATE of evidence, role escalation and replication-role bypass fail. Add future
   object grant tests before allowing migrations under the new ownership layout.
5. Rehearse credential cutover and pool replacement offline. During an approved
   maintenance window, drain writers, migrate, replace the runtime credentials via
   the secret store, restart pools and verify the actual session role and behavior.
   Record a separately approved rollback path; do not make superuser fallback automatic.

A future forward migration could add statement-level TRUNCATE rejection and ALWAYS
triggers as defense in depth after compatibility tests. No trigger constrains a
superuser who can disable/drop it. This task deliberately adds no role/grant/trigger
migration: the runtime privilege inventory and deployment separation are prerequisites,
and changing permission grants is outside the implementation authorization.

## D2: Protect canonical history after a per-table audit

`BitemporalEntity` exposes supersession as the ordinary mutation and rejects an
instant before `recordedAt`; immutable JPA mappings are not database enforcement.
Current-version partial unique indexes and raw foreign keys protect different
properties. They do not prove immutable history or valid interval ordering.

Prepare an explicit matrix for every canonical and temporal override table: identity,
immutable evidence columns, allowed transition, delete/repair/recovery paths, valid-time
meaning, and affected callers/migrations. Audit SQL as well as JPA and retained-data
recovery operators. Do not infer valid time from a trading date or receipt timestamp.

The candidate ordinary transition is a one-time NULL-to-timestamp supersession,
with no changes to payload, identity, raw reference or original temporal fields,
and a timestamp no earlier than recording. Confirm this separately for each table;
do not impose it globally before auditing legitimate maintenance. Design privileged,
audited repair outside runtime access rather than a runtime bypass flag.

Use PostgreSQL tests for legal insert/supersession, second supersession, payload/raw
rewrites, deletion, invalid intervals and rollback. Audit existing violations in an
approved offline dataset before proposing `NOT VALID` constraints followed by staged
validation. CHECK validation scans and trigger installation locks need measured rollout
budgets. Applied migrations remain unchanged; no temporal policy is changed here.

## D3: Measure date access and rebuild cost before indexing

`CanonicalSaleItemRepository` and `CanonicalPaymentRepository` filter current rows by
trading date. V40's partial indexes lead with sale number, serving a different lookup.
The review's non-ANALYZE plans show sequential scans, but establish no latency.
`PaymentProjector.recomputeAll` deletes resolved rows and materializes current payment
rows; startup invokes several full rebuilds. An index alone does not bound those rebuilds.

Use a resource-limited, disposable PostgreSQL 16 environment, isolated from production.
Generate representative synthetic volumes and skew (review counts were approximately
1.54 million sale-item and 1.02 million payment versions), including several historical
versions, sparse dates, and concentrated busy days. Mark results synthetic. Any use
of a production-derived dataset requires separate access/data-handling approval.

Measure `EXPLAIN (ANALYZE, BUFFERS)` and wall time for one-day, one-week, annual and
supported-history filters, incremental date recomputation and startup/full rebuild.
Record hardware/resource limits, cold/warm cache, row counts, write volume, WAL,
temporary storage, lock waits and concurrent-ingest effects. Compare candidate partial
indexes on `(trading_date) WHERE superseded_at IS NULL` for the two tables, and only
add included/filter columns when actual plans justify them. Measure insert/supersession
overhead and index size as well as read gains. Set acceptance budgets before comparing.

If justified, use new migration numbers and plan concurrent index creation outside
Flyway's normal transaction with explicit invalid-index retry handling, or approve a
measured maintenance-window build. Do not silently choose a blocking large-table index
build. Avoid blanket foreign-key indexes: raw parents are append-only and date and
recovery access patterns need separate evidence. Rebuild chunking requires its own
visibility/atomicity design and deterministic concurrency tests, not an incidental
performance rewrite in this repair.

## D4: Establish recovery objectives and perform a restore rehearsal

The prior review verified a retained archive checksum and attributed its TOC listing
to the release record. Neither proves recoverability. Its observed `archive_mode=off`
does not establish all external backup capabilities. This task did not open or restore
that archive and cannot certify backup coverage, PITR, RPO or RTO.

Obtain owner decisions on tolerated data loss (RPO), downtime (RTO), retention/legal
holds and recovery scope. Inventory scheduled backups, off-host location, encryption,
key recovery, retention, monitoring and responsibility. Then separately authorize a
restore rehearsal with a protected, verified backup and enough isolated disk/memory.

The rehearsal must restore into a disposable PostgreSQL 16 instance without production
connectivity; capture exact archive identity, PostgreSQL/tool versions, failures and
elapsed restore/startup times. Check schema/Flyway checksums, raw byte hashes, foreign
keys/current uniqueness, representative canonical history and resolved recomputation,
then exercise the matching application version with connectors and replay disabled.
Validate approved business totals and provenance on the restored data. Rehearse any
proposed forward migrations and old/new binary compatibility. Test secret/key retrieval
without logging secrets. Record an evidence-led pass/fail against agreed RPO/RTO.

For PITR, separately design and rehearse base backup plus continuous WAL archive,
retention and recovery to a selected timestamp; an ordinary dump cannot demonstrate
PITR. Include a failed-release recovery decision that explicitly accounts for writes
after the backup, a failed-state evidence copy, and authorized cleanup of only the
disposable resources. A production restore or data repair needs its own approval.

## Release gates and outstanding authorization

Local code/test evidence accompanies the implementation disposition. It is not
production acceptance or CI evidence. Before an approved release, review the exact
commits, migration diff (including an empty diff), replay defaults, admission behavior,
query bounds and lock-duration implications. Drain in-flight writers before replacing
an old binary: old writers do not participate in a newly added advisory-lock protocol.
Rebuild only through the approved application path after all writers use the new code;
do not repair financial data with ad hoc SQL.

Publish/push, merge, deployment, production inspection or mutation, role cutover,
index installation, source calls, stale-run clearance, backup access and restore
rehearsal all require separate authorization. Business decisions remain stock period
aggregation, recovery objectives and permission mapping. Existing winner rules,
source identities and temporal semantics are unchanged.

Unchecked: actual current roles/schema/data, representative performance, production
source completeness, backup contents, restore readiness and operational acceptance.
Material risks remain excessive runtime privileges, application-dependent canonical
protection, large rebuild costs and unproven recoverability until the above work is
approved and evidenced.
