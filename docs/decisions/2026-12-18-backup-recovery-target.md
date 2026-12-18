# Production data: lose at most 15 minutes, recoverable off this VM

**Status:** Accepted 2026-12-18.

The raw ledger is the system of record, and some of it, such as scraped history, cannot
be fetched from its source again. Today the only backup is a manual `pg_dump` per
release, written to the same VM that runs production; on 18 Dec 2026 the newest was from
October, and no host cron job or timer takes one. Losing the VM's disk would lose every
source that cannot be replayed.

The target is a recovery point of at most 15 minutes and a copy that survives loss of
this VM: continuous WAL archiving plus a nightly base backup, both stored off the host,
with a restore rehearsed every quarter against a scratch database. A backup that has
never been restored does not count.
