# Fresh read-only recovery findings — 2 December 2026

This records the earlier read-only pass. The [subsequent preparation update](recovery-preparation-update.md) supersedes publication, deployed-artifact and backup/restore statuses where completed.

Historical execution remains held. Read-only evidence was authorized by the current user request. No operator execution, authenticated browser distribution, manifest-apply, compensation, backup creation, restore, vendor retrieval or production data mutation occurred.

## Publication is separate

PR [294](https://github.com/stirlingwdonaldson/goldys/pull/294) is open into main at exact head `6ce6c19742b794869d89c2bfbbc952a8e2bc7a55`. Remote main remained `d73e5cdf` when refreshed; no changes since candidate base. All seven reported checks passed: agent guidance, backend, Docker image builds, forecast runtime, both frontend configurations and Pi adapter. The PR contains the standalone operator, its tests and documentation only; no Tanda, V128 or labour changes. No merge or deployment occurred. This fresh evidence packet is a separate local branch, not part of that published commit.

## Production baseline

At **2026-12-02 18:05:37.646573 Australia/Melbourne**, one PostgreSQL REPEATABLE READ, READ ONLY transaction captured every canonical version matching exact receipt-line identities from all thirteen SHA-verified retained originals. Both transaction and default read-only settings were verified `on`. No date/site filter could hide a conflicting identity. Queries used at most 1,000 identities, a 10,001-row truncation sentinel, 10-second statement/1-second lock/15-second idle timeouts, a 180-second client deadline and an enforced 128-MiB output-file cap. All completion/sentinel checks passed.

Among **411,260 original identities**, **41,743** have current facts and **369,517** are absent. There are **41,762 historical versions**, including 19 superseded versions, and **zero duplicate current identities**. See [per-file counts and hashes](fresh-baseline-summary.json). These are observed identity-presence counts, **not approved insertion counts or manifest-preview results**. Server policy, field conflicts, qualifications and concurrent changes remain to be checked. Identities outside the thirteen originals were not enumerated; no whole-database history or reporting-completeness claim follows.

Full canonical rows, all modeled fields/raw links/bitemporal axes, SQL and extraction script remain private in `/tmp/goldys-lightspeed-readonly-20261202` (directory 0700; evidence files 0600). Combined NDJSON SHA-256:

`69cffd80ff4b6e40c6ad39ab8d686ae83a4c509c762dee7cda3c8a01eed217a4`

The machine packet records the script hash and each scope's baseline hash. Originals were verified before querying; no raw payload was printed or committed. This temporary VM directory is evidence storage, not an off-VM backup or retention guarantee. An authorized owner must arrange durable private preservation.

## Deployed compatibility and resources

Selected non-secret Docker/SQL/filesystem metadata was inspected around 18:05 Melbourne:

- PostgreSQL **16.15**, latest successful Flyway migration **127**, database size **3,707,739,159 bytes**. No V128 rollout was observed.
- Backend image `sha256:a66f2729a28e5f6dabe1eb8b5fb1a068b5587864e1000ede54a9f4b61a5765f2`, OCI revision `d380ff3eb`; running JAR SHA-256 `d97417221b25870f44702764914d82117c9e9a31e0e28ce062508966f08a9a40`. Image revision is not a locally available Git object, so it cannot establish exact endpoint implementation equivalence here.
- Frontend image `sha256:fdccb3730ae36cc7e36163d7500c8e5f3c3c5890b8851963a57e173e723a3958`; no OCI revision label. Backend started 04:42:09 UTC; frontend 04:45:11 UTC.
- Backend/frontend/PostgreSQL have Docker Memory=0, NanoCPUs=0 and no explicit PidsLimit. These mean no configured caps in those fields, not unlimited host capacity. A one-shot sample showed backend 3.366 GiB, frontend 106.5 MiB, PostgreSQL 197.3 MiB against a 22.9-GiB host memory display.
- Root filesystem: 195G total, 23G available, 88% used; `/tmp` is tmpfs, 12G total, 7.1G available. Database size does not predict dump, restore, WAL or projection-rebuild peak space. Do not use tmpfs as a durable checkpoint.

Committed main supports v2 previews, 2-GB multipart settings and bounded preview transactions; these are source-level defaults only. Effective deployed JVM heap, multipart overrides, reverse-proxy body/deadline limits and current v2 policy/whitelist compatibility remain unverified. No environment files, credentials, full Docker configuration or process command lines were read. Do not infer compatibility from V127 alone. A successful bounded authenticated preview and attributable deployed artifact mapping are still required.

## Access boundary and owner completion

No authenticated browser/API session is exposed through the available tools. Existing credential-free local PostgreSQL access was used only for the authorized read-only baseline. No cookies were extracted, login was bypassed, or sessions minted. Consequently **all thirteen authenticated MISSING manifest previews remain pending**. See the [owner-session procedure and independent review](fresh-evidence-review.md). Preview observations must remain distinct from execution approval; retain full response bodies privately and publish only aggregates/hashes.

## Backup arrangements and remaining gates

The documented `/home/stiring/goldys-backups` directory exists, owner `stiring`, mode 775. No regular files were found at its immediate root. The inspected system timer listing showed only `dpkg-db-backup`, not a Goldy's backup timer. This limited observation does **not** establish that no backups exist: nested locations, user timers, cron, external/off-VM services and actual artifacts were not examined. No backup contents were opened.

Existing committed procedure prescribes a consistent/quiesced PostgreSQL dump, hash and isolated PostgreSQL 16 restore. It is not evidence of an operational checkpoint or successful rehearsal. The [independent backup assessment](backup-readiness-review.md) proposes the smallest validation: identify the actual arrangement and responsible operator; approve one recovery-specific consistent checkpoint and isolated restore; bind the baseline, authoritative raw-byte integrity and receipt/history checks; measure restore time and storage, then agree RPO/RTO and post-checkpoint receipt preservation. Do not create or restore anything under this read-only authorization.

**Technical gates:** authenticated per-original MISSING previews, attributable deployed compatibility and effective request/resource limits, fresh receipt reconciliation and a validated recoverable checkpoint. Refresh/reconcile this baseline against later preview snapshots; thirteen sequential previews are thirteen independent snapshots.

**External-control gates:** attributable account/site/timezone/filter semantics; monthly financial/adjustment controls; independent native identity/population assurance; evidence for unobserved 28 January and 25 December. Same-Insights annual totals do not close these gaps. No duplicate original exports are justified. Resolve or explicitly approve specific qualifications; software success cannot waive them.

**Authorization gate:** exact missing-only execution approval remains absent, as do backup/restore and compensation approval. Corrections remain excluded. No completeness, financial acceptance or payroll acceptance is claimed.
