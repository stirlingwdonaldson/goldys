# Production data needs backups that survive losing this VM

**Status:** Accepted 2026-12-18. Requirement only; implementation is deferred.

The raw ledger is the system of record, and some of it, such as scraped history, cannot
be fetched from its source again. Today the only backup is a manual `pg_dump` per
release, written to the same VM that runs production. On 18 Dec 2026 the newest one was
from October, and no host cron job or timer takes backups. Losing this VM's disk would
lose every source that cannot be replayed.

The requirement:

- **Recovery point:** lose at most 15 minutes of data. That means continuous WAL
  archiving plus a nightly base backup, not periodic dumps alone.
- **Location:** a separate VM on the Proxmox server, not the production VM.
- **Second copy off the physical host (later):** a VM on the same Proxmox server does not
  survive the host's disks, hardware or a compromise of the host. A weekly encrypted
  copy to storage outside the building is required, but not in the first build.
- **Restore test:** restore into a scratch database every quarter. A backup that has
  never been restored does not count.

The backup tooling, the target VM and their credentials will be chosen when this is
implemented.
