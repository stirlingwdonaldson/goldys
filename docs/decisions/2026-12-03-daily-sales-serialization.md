# Serialize daily-sales writes and snapshot provenance

Concurrent corrections to different sources share one resolved trading-date row.
Per-source row locks cannot protect that row, and cannot lock absent canonical keys.
A full rebuild and rule edits also span dates, making a per-date lock scheme harder
to order safely when ingestion batches already hold locks from earlier dates.

Use one PostgreSQL transaction advisory lock (7158726401129) for the daily-sales
domain. Every canonical writer, override, rule mutation and projector takes this
before daily row locks or snapshot reads and holds it through commit. Rule deletion
locks before even loading its target; all rule mutations take this lock, including
product rules, so target identification cannot introduce a second acquisition order.
Existing connector ingestion and startup rebuild callers do not lock daily rules,
overrides or resolved rows before entering these services. The lock is reentrant in
one transaction. PostgreSQL releases it on rollback and process/connection loss.

Writers check actual PostgreSQL isolation, rejecting isolation other than READ
COMMITTED; joining an existing transaction ignores annotation-level isolation by
default. At READ COMMITTED, statements after a wait see the preceding commit.
This costs cross-date throughput and holds ingestion during a daily full rebuild.
Measure those waits before adopting a more concurrent locking scheme. No schema
migration, source identity change, financial-policy change or data repair is needed.

Provenance takes an independent read-only REPEATABLE READ transaction so metadata,
amount, applied threshold and trust cannot span projection commits. REQUIRES_NEW
also protects calls from a surrounding READ COMMITTED transaction. Current canonical
observations may be newer than a lagging projection; the amount and resolution stay
those persisted by that projection, with its trust resolvedAt timestamp. Connection pools need capacity
for the independent read transaction when a caller already has a transaction.

Deleted-sale date corrections invalidate both former and new dates using the existing
after-commit queue; rollback must not publish a committed correction. Incremental
projection must match rebuilding from current canonical rows, excluding rebuild time.

Rollout must drain old application writers before relying on this lock: old binaries
do not participate. A new-version full daily rebuild restores projections from current
canonical evidence after the writer transition; it is a separately authorized
operational action. The code change does not repair production or claim prior
financial completeness. No production access was used for these synthetic regressions.
