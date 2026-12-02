# Supplemental deployed-compatibility and compensation review

Prepared from local code, committed runbooks and privately retained artifact/baseline evidence. This reviewer made no production,
network, authentication or compensation requests. The coordinating agent owns any newly
authorized production inspection, backup and isolated restore. No apply, correction or Tanda
operation is included. The earlier baseline and preview preparation are reviewed separately in
[fresh-evidence-review.md](fresh-evidence-review.md).

## Independently verified deployed artifact

The coordinating agent copied the deployed JAR after the user's explicit authorization and
performed an offline local compile/package with Java 25 and Gradle 9.5.0. This reviewer then
independently hashed both local files:

- Private deployed artifact: `/tmp/goldys-lightspeed-readonly-20261202/deployed-app.jar`.
- Local package: `/tmp/goldys-lightspeed-fresh-evidence/backend/build/libs/platform-0.1.0-SNAPSHOT.jar`.
- Both are **86,993,854 bytes** and have identical entire-file SHA-256
  `d97417221b25870f44702764914d82117c9e9a31e0e28ce062508966f08a9a40`.

The reviewer additionally compared all **1,750 ZIP entries** by uncompressed SHA-256, including
all **133 packaged library entries**, with no missing, additional, duplicate-name or different
entries. All **1,329 application class files** match the local compiled output. The private
compatibility report records **127 matching resources**, including the immutable recovery
manifest and packaged application configuration. The whole-artifact equality covers the
recovery, receipt/compensation, canonical, transaction and security classes and their packaged
dependencies, rather than only a selected call chain. A local `git diff --exit-code 6ce6c197 --
backend` comparison returned zero with no output; the reviewed backend source has no tracked
change against that candidate.

The earlier runtime-classpath comparison found 142 local runtime dependencies versus 133
packaged entries because Gradle's runtime configuration includes starter marker JARs while
Boot packaging adds its jarmode tools. The final packaged-artifact comparison supersedes that
intermediate packaging-shape difference: all packaged bytes, including libraries, are equal.

This establishes the copied deployed artifact's equality to the locally reproduced reviewed
backend. It closes the earlier unavailable-revision attribution gap for that artifact. It does
not establish runtime configuration overrides, effective heap/pool/proxy limits, database grants,
or successful authenticated endpoint behavior. `jcmd` is reported absent in the runtime image;
no substitute JVM or management-agent activation proves the live heap. The user asked to skip
the authentication step, so all thirteen authenticated previews remain explicitly pending;
they have not been bypassed or replaced by offline results. No apply is authorized.

## Independently verified provisional identity sets

This reviewer rehashed each of the thirteen private `*-proposed-missing-identities.json` files
and checked the corresponding `proposed-identity-summary.json` entry without printing source
IDs or rows. Each set is distinct, sorted, and exactly equals its original receipt-line key set
minus the current identities in the retained baseline. Per-file counts and hashes agree; the
total is **369,517**. Every summary retains the status
`PROVISIONAL_BASELINE_ONLY_NOT_SERVER_PREVIEW_OR_APPLY_APPROVAL`.

These exact sets provide a reviewable baseline-derived proposal. They remain provisional:
the server may reject existing financial/date/site/version conflicts, and later previews may
observe concurrent changes. No server state/preview digest, approved insert population or
execution authority is inferred from these files.

## Artifact inspection protocol used for the review

The recorded running JAR hash is
`d97417221b25870f44702764914d82117c9e9a31e0e28ce062508966f08a9a40`; the image's revision
`d380ff3eb` is unavailable as a local Git object. Neither a revision label nor V127 establishes
that the deployed recovery code equals the reviewed code.

The review protocol is a private, bounded copy of **the application artifact only**:
the coordinating agent may stream `/app/app.jar` through `docker exec ... cat /app/app.jar`
into the existing 0700 evidence directory, with umask 077, a finite process timeout and a file
size cap. Check the named file's size first, choose a cap covering that observed artifact with
headroom, and reject truncation/nonzero exit. Hash the completed bytes and compare with the
previously recorded running-JAR hash. Do not use `docker cp /app`, environment files, arbitrary
container directories, a full inspect/environment dump, or execute code from the copied JAR.
Selected mount metadata should establish whether `/app` or `/app/app.jar` is replaced by a
mount; a filtered `docker diff` check for that path can identify changed container-layer bytes.
These are artifact-attribution checks, not changes to the running service.

Use a source-attributable local reference. Compiled classes are retained at
`/tmp/goldys-release-readiness/backend/build/classes/java/main`, but file presence and timestamps
do not prove which source produced them. Prefer a retained build with an existing source/build
record; otherwise compile the pinned reviewed source locally with the committed wrapper and
Java 25, recording source revision, working-tree diff, Java/compiler version and class hashes.
A local compile needs no production restart or deploy. Do not silently call an older or mixed
build the reviewed main artifact.

Compare uncompressed ZIP-entry SHA-256 values rather than ZIP timestamps or compression bytes.
An identical outer JAR hash establishes artifact-byte equality. If outer hashes differ, compare
all application classes and dependency entries where feasible, then report the narrower exact
families that match. The recovery/security minimum includes all `$` nested class files for:

- `LightspeedHistoricalRepairController`, `LightspeedHistoricalRepairApplicationService`,
  `LightspeedHistoryRecovery`, `LightspeedHistoryManifest`, `LightspeedSaleItemCsvParser`,
  `LightspeedSaleItem`, `LightspeedHistoricalRepair`, `LightspeedRecoveryBudget`,
  `LightspeedHistoryEvidence`, `LightspeedHistoryCompensation` and the financial input mapper
  in `LightspeedSaleItemIngestService`.
- `CanonicalSaleItemRepair`, `CanonicalSaleItemRepository`, `CanonicalSaleItemIngest`,
  `CanonicalSaleItem`, `BitemporalEntity`, `BitemporalRepository`, `SaleItemInput` and
  `SaleAdjustment`, including source-identity locks and current/history queries.
- `RawLedgerQuery`, `RawRecordRepository`, `RawRecord`, `RawPayloadService`,
  `IngestionService` and receipt/run/stage persistence collaborators reached by those classes.
- `SecurityConfig`, `SpaCsrfTokenRequestHandler`, `MustChangePasswordFilter`,
  `CurrentUserService`, `AccountUserDetails`, `PermissionService`, `PermissionLookup` and its
  implementation, plus the role/resource/action types they use.

The `BOOT-INF/classes/lightspeed-history-20261126.json` resource must match exactly, including
the original whitelist and correction preconditions even though corrections remain excluded.
Compare the application-properties resources by hash and inspect only named nonsecret limit
keys; do not publish full configuration contents. Hash all `BOOT-INF/lib` entries and classpath
metadata, or explicitly qualify unmatched Spring transaction/web/security, Jackson, Hibernate
and PostgreSQL dependencies. Matching app classes against different libraries is narrower
evidence than an identical deployment artifact.

If a class differs, missing symbols, disassembly or a successful endpoint request can explain
the difference but cannot establish byte equality. Keep any `javap` output private: it includes
code constants. Record only paths/hashes and reviewed semantic findings publicly. A successful
authenticated MISSING preview additionally establishes the live endpoint's policy and behavior
for that exact original/snapshot; it does not prove apply or compensation behavior. Any material
unexplained difference leaves execution compatibility held.

## Effective resource checks without credentials

Collect only named fields. No environment dump, process command line, `jcmd VM.command_line`,
system-property dump, Actuator environment/configprops exposure or management-agent activation
is needed or authorized by this plan. Existing read-only management access may be used if
already enabled and accessible normally; do not enable it to fill an evidence gap.

| Limit or observation | Safe selected evidence | What remains unproved if unavailable |
| --- | --- | --- |
| Actual JVM heap | Existing management heap maximum/used/committed; if the installed JVM supports it, selected `jcmd 1 GC.heap_info` and numeric `InitialHeapSize`, `MaxHeapSize`, `SoftMaxHeapSize`, `MaxRAMPercentage` flags from `VM.flags` | JVM max heap cannot be inferred from Docker stats or a **new** `java -XX:+PrintFlagsFinal -version` process. A new process is a different JVM. Attach tools may be absent in the JRE image; do not install or activate agents implicitly. |
| Container/host bounds | Named Docker Memory/MemorySwap/NanoCPUs/PidsLimit fields; exact cgroup memory.max/current/high, pids.max/current, cpu.max; selected `/proc/1/limits`; host memory and filesystem free bytes | Zero/unset Docker caps do not mean unlimited host resources. One sample does not measure recovery peaks, GC pressure or projection costs. |
| Spring multipart | Existing read-only runtime `MultipartConfigElement`/equivalent management values: max file, max request, threshold/location qualification | Source defaults of 2 GB and matching configuration hashes cannot exclude runtime overrides. Do not read environment files or expose env/configprops. Largest reviewed original is 3,104,742 bytes; success on the four-line original does not test that size. |
| Tomcat upload/connection | Existing read-only Connector/ProtocolHandler attributes: maxPostSize, maxSwallowSize, maxConnections, maxThreads, connectionTimeout, connectionUploadTimeout and disableUploadTimeout | These are distinct limits; connection timeout is not an overall synchronous request deadline. Missing management access leaves effective values unknown. |
| Hikari acquisition/concurrency | Existing Hikari management values: maximum/minimum pool sizes, connectionTimeout, active/idle/waiting counts; named configured JDBC network timeout if exposed | PostgreSQL max_connections is not the application pool limit. Code transaction deadlines do not bound waiting for a connection or all network/commit behavior. |
| Live route/proxy | Attributable effective configuration for the actual `platform.swd.sh` request path, selecting only body/deadline/buffering limits and route identity | Committed Next rewrite source establishes intent only. Cloud edge account/plan limits or tunnel runtime overrides may be unavailable; do not infer them, read tokens or contact a vendor. A small successful request gives a lower bound, not the maximum or an overall deadline. |
| Database limits | Read-only selected `pg_settings` names for max_connections, statement_timeout, lock_timeout, idle_in_transaction_session_timeout and effective user/database overrides of **those named settings** only | A new SQL session's defaults do not prove the app transaction's SET LOCAL values. Matching `LightspeedRecoveryBudget` bytes establishes the code that sets them; no deliberately long/locking production test is needed. |
| Space/checkpoint headroom | Named filesystem free-byte and database-size metadata, backup artifact size and isolated restore measurements under the separately authorized procedure | Database size does not establish compressed dump size, WAL growth, temporary upload/projection/restore peak requirements or durable retention. `/tmp` tmpfs remains temporary memory-backed storage. |

Code-level defaults remain read preview 30 seconds, write batch/compensation 20 seconds,
evidence stage 10 seconds, statement 10 seconds, lock 1 second, idle transaction 15 seconds,
forward scheduling 60 seconds, four workers and 2,000 facts/request in 25-row batches. They
become attributable deployed code limits only after the relevant byte comparison; they remain
different from an end-to-end HTTP wall-time guarantee. Preview-collector client limits likewise
do not prove deployed capacity. Keep an explicit unknown for each unavailable effective limit
and agree finite operational thresholds before any later execution approval.

## Receipt-only compensation procedure review

The [receipt-enabled runbook](../../operations/lightspeed-history-recovery.md) and
[rehearsal/receipt-discovery procedure](../../../ops/audits/lightspeed-rehearsal-20261202/README.md)
agree with `LightspeedHistoryCompensation`, `LightspeedHistoryEvidence`, `RawLedgerQuery` and
`CanonicalSaleItemRepair` on the following boundaries. This is review only: no compensation
preview or apply is requested here.

1. After any unknown forward outcome, stop new recovery requests and discover **all** matching
   plan IDs and committed batch receipts for the exact approved preview digest. A RUNNING/failed
   ingestion run, CSV raw UUID, current raw reference or newest matching plan alone is not proof
   of a committed batch or server completion. Reconcile missing receipts and outstanding server
   work before proposing any new recovery or compensation action. Ordinary ingestion is not
   paused by inference.
2. Select exact receipt UUIDs, separately approved as a compensation population. Legacy writes
   without committed receipt evidence remain held. Each receipt binds at most 25 before/after
   snapshots, original plan/hash, original CSV/hash, preview/baseline digests and mode. The binary
   revalidates authoritative byte length/hash, source/fetcher/content type, strict schemas,
   original manifest and per-identity source values; it does not accept caller-supplied balances.
   A 25-fact receipt can still reparse the associated original file, so it is not a promise of
   negligible memory or execution cost.
3. The read-only `POST .../compensation-preview` takes only `batchReceiptRawId` under existing
   session/CSRF and connectors WRITE permission. Preserve its full private state/history digest,
   receipt hash, mode, held count, alreadyCompensated and completion hash. Any nonzero held
   count, missing/tampered proof or history beyond 64 versions per identity requires review.
   Fresh preview evidence does not itself authorize compensation.
4. For a future **separately authorized missing-only withdrawal**, require receipt mode MISSING
   and the exact reviewed digest; submit one full receipt to `POST .../compensation-apply` with
   `batchReceiptRawId` and `approvedPreviewSha256`. The binary takes table/source locks,
   recomputes the preview and rejects stale or held batches before mutation. One receipt is
   atomic; previously completed receipts remain committed if a later request fails.
5. MISSING compensation closes only the exact recovery-produced version's `superseded_at`.
   It preserves valid time, all fact fields, immutable originals and old versions, leaving no
   current fact for that observation. It does not create a balancing zero/negative sale or
   assert that Lightspeed deleted the sale. Intent/result evidence and affected-date projection
   events commit atomically with that batch. Original as-of membership remains queryable.
6. An unchanged retry is idempotent only when completion/intent bindings, current state, closed
   produced version and full bounded history digests still match. Later legitimate financial
   or metadata successors are held even when they reuse the original CSV raw UUID. A lost
   compensation response is not rollback; discover/reconcile retained result evidence first,
   then obtain a fresh preview before any authorized retry.
7. Reconcile exact withdrawn identities, preserved histories/fields/raw provenance, historical
   as-of membership, receipt membership and resolved line/day/merchandise convergence. Missing
   current membership remains absence, not verified zero sales. Do not delete raw or canonical
   history, reopen an old version, infer an inverse replay, or restore a whole production
   database over legitimate later writes.

The code also supports CORRECTIONS receipts by creating a new successor with the old financial
pre-version's complete fields and compensation-intent provenance; it does not reopen the old
row. That capability is outside the current missing-only scope and must not enter the proposed
receipt population or execution commands. Receipt-based compensation and an isolated backup
restore rehearsal are complementary evidence; neither authorizes applying the other to production.

## Checks and remaining limits

This supplement now records independently verified artifact equality and provisional identity
sets, alongside local code/runbook review and the effective-resource inspection plan. No backend
change or heavy suite was needed for this verification. The parent agent records effective
values, unavailable surfaces and backup/restore findings separately. Effective runtime overrides
remain unknown; artifact equality does not close those gaps. Authenticated previews remain
pending at the user's request. No credential extraction, minted session, security bypass,
production apply or compensation invocation occurred in this review.
