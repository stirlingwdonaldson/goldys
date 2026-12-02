# Merged software and recovery preparation — 2 December 2026

This update supersedes earlier pending statuses only where an observed result is recorded below. Recovery application, financial corrections, compensation execution, production restoration and Tanda rollout remain unauthorized. Authenticated previews were deferred at the owner's request; no authentication bypass was attempted.

## Software publication

PR [294](https://github.com/stirlingwdonaldson/goldys/pull/294) merged through the normal protected-main process with the requested exact head `6ce6c19742b794869d89c2bfbbc952a8e2bc7a55`, successful PR checks and no protection bypass. Resulting main commit:

`b3c28bd23c515cafa7548bb2d9cdff136383c523`

[Main CI run 46830886069](https://github.com/stirlingwdonaldson/goldys/actions/runs/46830886069) completed successfully: agent guidance; backend tests/format/build; Docker image builds; forecast runtime; frontend Pi=false and Pi=true; Pi adapter. No deployment, authenticated operator distribution or recovery invocation occurred. All other worktrees were preserved.

## Exact proposed data change, still provisional

The thirteen unchanged retained originals contain 411,260 globally distinct identities. The 18:05:37 Melbourne exact-key baseline identified 41,743 current facts, 19 superseded versions and 369,517 absent identities, with no duplicate current identities. Private per-file sorted identity sets now specify every proposed absent identity; [aggregate counts and set hashes](provisional-missing-identity-summary.json) make the proposal reviewable without exposing those identities. Independent review rehashed the files and verified their exact set difference against the originals and private baseline.

If subsequently approved and accepted by fresh server previews, the proposed operation would insert only those absent observations, retaining original-byte provenance and source qualifications. It would leave every existing fact, amount, tax, quantity, metadata, version and history unchanged. Existing financial mismatches remain retained: no financial corrections, inferred zeroes, metadata normalization or post-correction annual targets are proposed. These identity sets are baseline-derived, not authenticated plans, final insert authorization or proof that every identity passes deployed server policy.

All thirteen authenticated MISSING previews remain pending because the owner elected to continue without the authentication step. The [reviewed preview-only procedure](fresh-evidence-review.md#owner-session-preview-only-completion) remains available. Do not run the recovery operator to obtain previews. Final proposed membership/digests must be reconciled against a fresh baseline and each independent preview snapshot before execution approval.

## Deployed compatibility and resources

The owner explicitly authorized a private bounded deployed-JAR comparison after automatic approval review initially rejected artifact copying as beyond metadata access. No credentials/environment files were opened. The private artifact was not executed or published.

A fresh offline build from the reviewed backend source produced an **identical entire JAR**:

`d97417221b25870f44702764914d82117c9e9a31e0e28ce062508966f08a9a40`

Both files are 86,993,854 bytes; all 1,750 ZIP entries match, including 1,329 application classes and 133 packaged libraries. Backend tracked content is unchanged from `6ce6c197`. This closes the artifact-equivalence gap despite the image's unavailable local revision label. See [comparison](deployed-artifact-comparison.json) and [independent review](deployment-compensation-supplement.md).

The earlier selected container/host observations remain applicable as observations, not capacity guarantees: no configured Docker memory/CPU caps for backend/frontend/PostgreSQL; approximately 23G root disk available before capture; 22.9-GiB host memory display. During capture a sample showed PostgreSQL approximately 113% CPU and 250.5MiB resident container usage. A later host sample reported 11,631MiB available memory but 7,880MiB of 8,191MiB swap used: do not infer spare performance from available RAM alone.

Whitelisted PostgreSQL settings: shared_buffers 128MiB, work_mem 4MiB, maintenance_work_mem 64MiB, max_connections 100, max_parallel_workers_per_gather 2, max_wal_size 1024MiB, min_wal_size 80MiB. Audit sessions explicitly disable parallel gathering and use bounded work memory. No `jcmd` was available in the runtime container. Database locale metadata, read separately from the checkpoint snapshot, is UTF8 (encoding6), en_US.utf8 collate/ctype, libc provider, collation version2.41; restore validation explicitly compares it. Effective private JVM/Spring overrides and upstream proxy limits remain unknown; matching packaged defaults does not prove those values. No diagnostic/configuration endpoints were enabled or secrets inspected to fill this gap.

## Recovery checkpoint and restore validation

The newly authorized online checkpoint uses an exported REPEATABLE READ, READ ONLY snapshot, explicit local socket/password-disabled connections, finite server/client/lock timeouts and private disk storage. It does not stop ingestion or mutate production data. MVCC table/schema controls and the complete database dump use the same exported snapshot. PostgreSQL sequence counters are nontransactional: their values are retained by pg_dump but are not asserted as same-snapshot controls. The first attempt failed safely before producing a dump because composite JSON output was multiline; the parser was corrected to JSONB, the failed directory preserved, and the successful attempt used a new destination.

Snapshot: **2026-12-02T07:21:41.936414Z (18:21:41 Melbourne)**.

Dump: **1,467,606,117 bytes**, SHA-256:

`b8e2ce4d7bcc55d5c3422a2b963ce58ca5b553457ac554e734c70632068bf0eb`

Same-snapshot control SHA-256:

`2d146d005f48cadc4d906487283f26c9f6ef4a5a75d33819975a704116b7d05e`

Capture elapsed 413.23 seconds, including 352.24 seconds recorded for dump/archive-list/hash work. Protected checkpoint location: `/home/stiring/goldys-backups/lightspeed-readiness-20261202T0725Z` (0700; evidence files 0600). This is a local disk checkpoint, not an off-VM copy or accepted retention policy. The thirteen original files and hash-verified baseline/control/script evidence are also preserved privately beside the dump. Its directory label is not the snapshot timestamp. All post-snapshot legitimate writes remain outside this checkpoint.

The database restore returned success with an empty error log. Verification then stopped twice before acceptance: first for a missing schema-output CLI argument, corrected without repeating the restore; then for schema text differences. Independent review found exactly fifteen CHECK clauses and one partial-index predicate where PostgreSQL distributed unlimited varchar-to-text array coercion over the same constant elements, plus three expected materialized-view refresh statements emitted only by archive schema extraction. The resumed verifier permits only those named forms/counts, preserves the original diff and checks every materialized view against its defining query. All other schema/control differences remain failures. Counts for all 97 base tables and content digests for the 14 selected tables matched exactly; the 207 captured constraints were all validated. The full raw-byte verification population is 76,686 records. Final validation **passed**: all 76,686 raw hashes and byte lengths match; all three materialized views exactly match their defining queries; checked sale-to-raw and raw-to-run orphan counts are zero; the raw append-only guard is enabled. All thirteen original identity sets match the restored checkpoint, confirming 369,517 provisional absent identities and 41,743 retained identities. The disposable target is confirmed stopped. See [aggregate validation and verifier hashes](isolated-restore-summary.json). Validation resumed for 856.13 seconds; this is not full restore time. No application boot, projection rebuild, authenticated HTTP smoke or role/ACL restoration was performed. There were zero new-format recovery receipts, so future receipt-graph integrity remains to be validated after any separately authorized execution. The original in-process restore timer was not persisted before the first verification stop, so no exact restore duration or RTO is claimed. The reviewed procedure uses the exact existing PostgreSQL 16 image, a unique network-none container, no published ports or production mounts, 2GiB memory/1CPU limits, and a 6GiB production-filesystem reserve monitor. It stops only that disposable target on failure/completion. See the [independent backup review](backup-readiness-review.md).

## Residual holds and incident procedure

Technical holds are authenticated original-by-original previews, effective request/resource limit confirmation, current receipt/outstanding-operation reconciliation. Data/schema restore checks are complete within the limitations above. No original exports need to be downloaded again. Numeric RPO/RTO, durable off-VM protection, retention/access ownership, acceptable checkpoint age and post-checkpoint receipt preservation remain owner decisions. The checkpoint is a rehearsal artifact until its freshness and recovery objectives are accepted for a particular operation.

External-control holds remain attributable account/site/timezone/filter semantics, monthly financial/adjustment controls, independent receipt-line population assurance, and evidence for unobserved 28 January/25 December. Annual same-model product totals cannot waive these gaps. No reporting completeness, financial or payroll acceptance is claimed.

For an unexpected or unknown forward outcome, stop new requests; preserve journals and discover **all** matching immutable plans and batch receipts; establish server completion before retry. Only exact receipt-bound MISSING withdrawals may enter a separate compensation proposal. A fresh compensation preview must bind the receipt and current/full-history state; concurrent successors or other held conditions stop the entire receipt. Authorized withdrawal would close only the exact produced system-time version and preserve raw bytes/history, never delete history or create balancing financial rows. Each receipt is atomic, not the whole recovery. Unknown compensation outcomes likewise require result reconciliation before retry. The [reviewed exact procedure](deployment-compensation-supplement.md#receipt-only-compensation-procedure-review) has not been invoked.

Whole-database restoration would discard legitimate post-checkpoint writes across domains and requires a separate incident/data-loss decision. Neither a successful isolated restore nor permission to prepare this checkpoint authorizes restoring production.
