# Independent fresh-evidence review

Status: local call-chain, final baseline script, private baseline and aggregate-conclusion reviews
completed. Preview-only browser preparation passes mocked checks. This reviewer has performed no production, network or authentication
operations. Production reads belong to the coordinating agent under the user's bounded authority.

## Preview effects and dependencies

The reviewed local path is `LightspeedHistoricalRepairController.historyPreview` →
`LightspeedHistoricalRepairApplicationService.historyPreview` →
`LightspeedHistoryRecovery.preview` → immutable manifest parsing and `review` → exact-key
`CanonicalSaleItemRepair.snapshot` / `repairSnapshotByRefs`. It requires the existing
`connectors:WRITE` grant, session authentication and CSRF. Multipart fields are the unchanged
original `file` and `mode=MISSING`; the endpoint is `manifest-preview`.

This path invokes no ingestion, stage, raw-evidence, canonical mutation, receipt creation or
projection-event method. The transaction is REQUIRES_NEW, read-only, REPEATABLE_READ, with a
30-second transaction timeout. Its transaction-local lock, statement and idle timeouts are
1, 10 and 15 seconds respectively. The immutable manifest caps each file at 25,000,000 bytes;
hash, receipt-line grain, row uniqueness/count, dates, site and financial arithmetic are checked
before reviewing. Snapshot queries use at most 1,000 exact source keys per batch. Session-local
timeout settings and ordinary request/security observability are distinct from recovery data writes.

An authenticated preview is separate from loading or invoking the browser recovery operator.
`goldysHistoryRecovery.run('MISSING')` can apply data and must not be used to collect previews.
No owner credential or session token is needed in a repository evidence artifact. If no usable
existing owner session is available, retain completed database/metadata evidence and leave the
thirteen endpoint previews pending for an owner-operated preview-only session; do not create,
reset or extract authentication to fill the gap.

## Exact baseline requirements

The preview looks up current `LIGHTSPEED` rows by exact source key **without a date predicate**.
A same-key row on a different date or a known site other than 96181 blocks the review. Therefore
a window-only baseline is insufficient: preserve the current rows for all manifest keys even
when their dates/sites differ, plus scoped current rows outside the manifest for population
residuals. Preserve all versions for identities needed to verify history invariance.

The server state digest includes each current version UUID, logical entity UUID, valid-from,
valid-to, recorded-at, exact closed time, and the complete `SaleItemInput`: source and key,
trading date, receipt number, item/product/SKU/category names, quantity, amount, unit sale price,
tax, unit cost, order/sale type, staff/register/table, raw UUID, adjustment object, numeric site
and ten-minute closed time. A full `canonical_sale_item` row also retains `superseded_at`.
Hash the privately retained deterministic full-field baseline bytes and record query/snapshot
time. Counts or financial aggregates cannot substitute for this evidence.

The response plan has policy, original hash, server state hash, mode, rows, retained, pending,
financial-correction count, retained-name-difference count, ordered change IDs and qualifications.
In MISSING mode, pending counts missing identities, while financialCorrections counts approved
existing mismatches that remain retained. Unapproved financial/version differences and date/site
conflicts reject the preview. A successful plan has no general-purpose hold set.

Thirteen sequential previews each have their own snapshot; they do not establish one shared
production snapshot. Record their individual times/digests and reconcile each proposed change
set to the bounded baseline. Any intervening state difference requires fresh review before a
later execution proposal.

## Safe bounded evidence review

Production SQL must retain read-only session/transaction enforcement and finite statement,
lock and idle timeouts, use static SELECT/COPY-out queries, restrict source/date/manifest-key
scope, and write private evidence only outside the repository. No temporary staging writes,
raw payload bodies, credential/environment reads, operation invocation or source retrieval are
needed. Nonsecret deployment inspection must select named fields; full container inspect or
environment dumps would exceed the authority. Aggregate summaries may be committed only after
checking that they contain no private rows, credentials or tokens.

The historical `verify-production.py` is not a suitable unchanged fresh MISSING verifier: it
uses a dated private baseline and hardcoded recovered/corrected/provenance counts and annual
post-correction totals. Derive fresh missing-only expectations from the actual baseline and
per-file proposed identities. Annual source-control agreement and the dated rehearsal remain
qualified evidence, not approval, independent completeness proof or missing-only target totals.

## Baseline-script preflight

Reviewed `/tmp/goldys-lightspeed-readonly-20261202/baseline.py` without execution. It validates
each original's hash, byte size, per-file unique row count and numeric source-key syntax, then
reads full canonical history for exact manifest keys in batches of 1,000. Each query selects
`c.*`, orders by source key/version UUID and uses a 10,001-row sentinel; reaching that sentinel
rejects the evidence rather than accepting truncation. This includes matching keys on unexpected
dates/sites and all returned old versions, without reading raw payload bytes.

The SQL is SELECT-only within one explicit REPEATABLE_READ READ ONLY transaction and ends with
ROLLBACK. PGOPTIONS additionally sets default read-only, a ten-second statement timeout,
one-second lock timeout and fifteen-second idle timeout; the outer process has a 180-second
deadline. The command uses `psql -X` and ON_ERROR_STOP. Failed process, incomplete query output
or sentinel overflow rejects the output. Private output uses umask 077; the containing directory
must already be 0700. There is no production configuration, backup, source or auth operation.

The final script incorporates the requested isolation assertion, duplicate-current counts and
128-MiB child-process RLIMIT_FSIZE enforcement. The resulting NDJSON is 38,465,666 bytes. The
findings explicitly distinguish manifest-key history from broader population/residual evidence.
The final private script SHA-256 is
`c7a2f97368b95fcf7dd3c41f64264b3b49054bab7765aae07709c6647fee1094`, matching the machine packet.

## Independent result and conclusion checks

Without querying production or printing private rows, this reviewer independently rehashed all
thirteen originals, the full private NDJSON and each per-scope full-history JSON. The public
summary equals the private extraction summary. The original key sets are globally disjoint and
contain 411,260 identities. Every returned row belongs to its source/key scope; version UUIDs
are unique within each scope. Current/history counts, missing-set differences and each scope's
original = current + absent arithmetic agree with the summary.

At `2026-12-02T18:05:37.646573+11:00`, the observed totals are **41,743 current identities**,
**369,517 absent identities**, **41,762 historical versions**, **19 superseded versions** and
**zero duplicate current identities**. The baseline digest is
`69cffd80ff4b6e40c6ad39ab8d686ae83a4c509c762dee7cda3c8a01eed217a4`.
These are presence observations, not server-approved missing inserts, proof of matching
financial preconditions or a recovery result. All thirteen authenticated previews remain
pending; no whole-database identity, source-completeness or reporting-acceptance claim follows.

The deployment conclusions are appropriately limited: image/JAR IDs and V127 do not establish
exact source equivalence or the effective preview contract. Unset Docker resource caps do not
establish spare capacity; one usage sample does not measure recovery peaks. Directory existence
and the inspected timer list do not establish a recoverable checkpoint or prove backups absent
elsewhere. Effective limits, receipt reconciliation, validated checkpoint, external controls and
execution authority remain gates. No required finding remains against the bounded conclusions.

## Owner-session preview-only completion

No browser/auth tool or usable owner session is established by this review. Endpoint previews
therefore remain pending. The following is an owner-operated procedure, not an instruction to
load the recovery asset or execute recovery:

1. Use one owner tab already authenticated normally at `https://platform.swd.sh`. Preserve the
   existing session and normal permission/CSRF handling entirely inside the browser. Do not
   export cookies, session storage, CSRF values, HAR files or copied authenticated curl requests.
   If authentication or the existing grant is unavailable, stop and retain the pending status.
2. Review the adjacent [preview-only collector](preview-only-owner.js), verify SHA-256
   `6a5cc6704073af3e6aa453345489b4ea7c0161bb873f1e6bbee2b3f69c0607f8`, and evaluate its complete
   contents in that tab's DevTools Console or local Sources snippet. Loading defines a frozen
   API and performs no file selection or requests. The collector is fixed to same-origin
   `POST /api/connectors/lightspeed/historical-repair/manifest-preview` and `mode=MISSING`;
   it contains no apply capability or recovery-operator invocation. Session authentication and
   the normal XSRF request mechanism remain inside the page; the token is never printed,
   returned or saved. No browser loading, distribution or invocation occurred in this review.
3. Invoke `await goldysHistoryPreviewOnly.collect()` once, with no arguments. Select the thirteen
   originals from the approval packet in the file picker. The collector checks every SHA-256,
   byte length and listed filename before the first request. It sends multipart field `file`
   with exactly one `mode` field equal to `MISSING`. Do not edit/re-serialize originals. It uses one sequential
   request at a time, no automatic retries, a 90-second client deadline and an 8-MiB streaming
   response limit. A timeout aborts the client wait; record it and stop rather than claim a
   completed preview.
4. Privately preserve each complete JSON response and its hash with request start/end times,
   original hash/scope, endpoint, mode and HTTP status. Preserve errors as errors without
   substituting locally calculated values for a server preview. No session/header values belong
   in the evidence. Keep the full ordered `changeIds` private; commit only reviewed aggregates
   and hashes. The collector attempts one private JSON download on completion or failure,
   preserving full response text, hashes and timestamps in memory. Confirm the actual file was
   saved before closing/navigating. If blocked, retain the page and retry only the download with
   `goldysHistoryPreviewOnly.download('the-returned-run-id')`; this makes no network request.
   Do not print `goldysHistoryPreviewOnly.evidence()` into shared logs or chat. Download success
   cannot be proven by an anchor click. No browser-local storage is used.
5. Check the response policy is `goldys-history-20261126-v2`, mode is MISSING, export hash and
   row count match the selected original, and rows = retained + pending. Pending must equal the
   distinct ordered change-ID count and exactly match absent identities derived from the fresh
   baseline. Compare retained financial/name differences to the qualified local comparison;
   preserve all qualifications verbatim. Financial corrections describe retained differences
   and do not authorize corrections. Stop on a conflict, malformed response, unexpected state
   difference or policy mismatch.
6. Record all thirteen plan/state/preview digests and their individual timestamps. Their
   snapshots are separate from one another and from the database baseline. Independently
   reconcile them before presenting a later exact recovery approval request. Do not send an
   apply request, load/run the recovery operator or treat zero pending as completeness proof.

## Collector checks and remaining limits

The collector was prepared locally and reviewed independently by the coordinating agent.
`bun test docs/plans/lightspeed-minimal-release-2026-12-02/preview-only-owner.test.js` passes
**7 tests / 98 expectations**: inert loading, exact embedded manifest, fixed thirteen previews,
token exclusion from evidence, complete-selection preflight and HTTP/mode/size failure stops.
It permits one collection per page, with no mode/endpoint arguments or automatic retry;
30-minute collection and 32-MiB evidence limits supplement per-request limits. Browser picker,
storage/download permission, actual session/CSRF, deployed responses and timeouts have not been
exercised. Evidence remains private in the tab until saved; closing it can lose unsaved results.
Heavy backend/frontend suites were skipped because no application code changed. Endpoint success,
deployed-byte equivalence, backup readiness, prior-operation resolution, completeness and recovery
authorization remain unestablished by this review.
