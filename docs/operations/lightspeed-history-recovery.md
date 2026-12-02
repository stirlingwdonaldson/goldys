# Reviewed Lightspeed history recovery

The guarded historical-repair controller has two additional authenticated multipart operations:
`/api/connectors/lightspeed/historical-repair/manifest-preview` and `manifest-apply`.
Both require the existing `connectors:WRITE` grant and normal session/CSRF protection.
They accept `file` (unchanged original CSV) and `mode` (`MISSING` or `CORRECTIONS`).
Apply additionally requires `approvedPreviewSha256` from a fresh preview of that same file/mode.
The older five-file repair endpoints retain their existing contract.

The immutable manifest is
[`lightspeed-history-20261126.json`](../../backend/src/main/resources/lightspeed-history-20261126.json).
It permits only the twelve monthly 2025 exports and 31 December 2023, site 96181,
411,260 unique source identities. Recovery inserts only missing identities; it never invokes
ordinary overwrite ingestion. Existing rows retain their metadata, including the ten reviewed
ginger-beer name differences. Financial differences block recovery unless they match one of
fourteen separately reviewed version/raw-reference/date/quantity/amount/tax preconditions.
Only `CORRECTIONS` creates successors for those differences. It retains every other field,
valid-time interval and old version. New rows retain absent metadata as unknown.

Preview is read-only and hashes the file, mode, complete current facts, version/provenance/time
fields and proposed identities. Apply recomputes it, persists original bytes and the plan through
the raw ledger, then writes at most 2,000 rows per request in 25-row transactions, with at most four workers. Every started batch is joined before
reporting a result, even after another batch fails. Source identity locks serialize concurrent
writes to the same key. Each transaction checks the complete expected version of each
selected identity. A stale preview fails before evidence ingestion; a changed batch precondition
rolls back that batch and returns explicit partial progress. Completed batches survive.
An interrupted request remains marked incomplete in the ingestion stages.

`inserted` and `corrected` count only committed rows in that request. `complete` means the selected
mode's planned work finished; it does not mean other modes or source qualifications are resolved.
`remaining` counts planned rows not committed; `failure` identifies a failed batch without exposing
SQL or source contents. After any partial result, obtain a fresh preview before resuming. A full
retry inserts no further canonical rows and creates no further correction versions. Raw evidence
of retries is intentionally retained.

An approved `MISSING` operation is a separate scope from `CORRECTIONS`. Reconcile missing-only
results and retained facts first; obtain fresh correction previews and separate explicit approval
before creating financial successors. The 2 December rehearsal observed 41,743 original current
rows, 369,517 missing identities and fourteen financial successors. Those are dated rehearsal
controls, not future apply counts. Derive the expected population from the approved fresh baseline
and previews, then verify original-byte provenance, financial values, old histories, retained
metadata, daily projections and merchandise queries. The rehearsal's 2025 totals after corrections
were quantity 454,317; gross sales 6,440,790.38; tax 583,412.68. Leave 28 January and 25 December
2025 unobserved; absence is not proof of zero sales.

The full private-data integration rehearsal is opt-in:

```sh
cd backend
GOLDYS_HISTORY_FULL_REHEARSAL=true ./gradlew test \
  --tests '*LightspeedHistoryFullRehearsalIntegrationTest.fullReviewedManifestThroughAuthenticatedOperation'
```

It uses the original files and baseline at the paths recorded in the
[earlier rehearsal](../../ops/recovery/lightspeed-history-20261126/README.md), inside PostgreSQL 16
Testcontainers. Historical raw references in the baseline fixture lack their originals locally;
the fixture temporarily removes their foreign key and restores it `NOT VALID` before recovery.
All newly written facts still require real raw bytes. Never apply this fixture procedure in production.
The ordinary CI suite uses a sanitised four-row schema fixture and injected failures on an existing
committed fixture. Original private exports are not committed; the opt-in rehearsal validates
the actual hashes and all original rows.

Qualifications remain: 35 retained receipt-evidence batches declare site 96181 as Goldy's Tavern,
but upstream company ID is unconfirmed. Preserve observed Australia/Melbourne sale-closed dates;
do not infer timestamps or a 02:00 trading boundary. Product Number is blank. Annual controls
match; monthly controls are absent. Product names are distinct source observations, not inferred
dish identities. No Parma Sauce is a modifier and must not count as a meal.

## Browser operator tool

This is a standalone repository script, **not** a deployed frontend asset. After separate
publication and recovery approval, verify the reviewed local file hash and evaluate its full
contents in the owner page's DevTools Console or a local Sources snippet. See the
[delivery and rollback packet](../plans/lightspeed-minimal-release-2026-12-02/software-release.md).
Loading and invocation are separate; `run('MISSING')` can apply changes and is not preview-only.

The [browser tool](../../ops/recovery/lightspeed-history-20261126/browser-recovery.js) is local
readiness work. Loading it in an authenticated owner browser at `https://platform.swd.sh` performs
no requests. A separately authorized operation explicitly invokes **one** mode:

```js
await goldysHistoryRecovery.run('MISSING');
// A separate, explicitly approved operation only:
// await goldysHistoryRecovery.run('CORRECTIONS');
```

Missing, combined or unrecognized modes fail before selection or requests. The tool never switches
modes. Each invocation selects all thirteen original files exactly once, hashes their bytes and
checks the committed manifest's row counts and `goldys-history-20261126-v2` response policy.
It previews every file before the first apply. Each file then receives a fresh preview which must
still match its preflight digest and plan. Subsequent bounded chunks use fresh previews and must
match the preceding committed counts and remaining ordered identity set. A stale or conflicting
preview/result, malformed response, failed batch, no progress, exceeded budget or transport error
stops the invocation. It does not automatically retry failures. Completion is checked with a fresh
read-only preview. It performs no extra empty apply retry; an explicitly requested retry is a new
invocation with a new evidence journal and fresh previews. After a zero-change apply, the entire
verification digest and plan must remain identical; changed state stops verification.

The tool validates mode-specific committed counts, completion/failure/remaining consistency,
operation raw UUIDs and the unique batch-receipt UUIDs expected for committed 25-row batches.
Every returned response is retained **before** validation, including failure responses and their
receipt IDs. The journal omits repeated change-ID lists to keep storage bounded; exact lists
remain in the server's immutable operation plan. It retains preview/baseline/export digests,
counts, qualifications, operation IDs, all returned receipt IDs, request status and timestamps.
The server remains responsible for authoritative CSV→plan→receipt proof and version preconditions;
client shape checks do not establish compensation eligibility.

Before dispatching an apply, its file, mode and approved digest are checkpointed under a unique
`goldys-history-recovery:<run UUID>` key in browser local storage. Responses are checkpointed before
validation. A storage failure stops further requests. All runs in this page remain available in
`window.goldysHistoryRecoveryEvidence`; a separate JSON download is attempted on both success and
failure. Preserve those private downloads, including stopped runs, before closing the page. If
storage fails after a response, returned receipts remain in memory and the attempted download;
export them before navigating away. Download failure is recorded as `downloadError` in the in-memory
journal. Do not clear earlier journals to hide an incomplete operation. The tool reads session/CSRF
credentials only inside the browser and does not include them in evidence.

An apply intent stays `OUTCOME_UNKNOWN` until a valid response proves its counts and receipts.
An HTTP failure, malformed reply, lost response or timeout can follow committed batches: **unknown
is not rollback**. Stop further requests and use the
[receipt-discovery procedure](../../ops/audits/lightspeed-rehearsal-20261202/README.md#lost-response-or-failed-final-stage-acknowledgement)
to inspect every matching operation and committed receipt. Reconcile that evidence before any
new invocation; a fresh preview alone cannot recover lost receipt IDs or prove whether work is
still running. The tool scans retained journals on every invocation, including after page reload,
and blocks the same file hash/mode while an earlier apply remains unresolved. After verifying server
completion, discovering all matching receipts and reconciling their effects, explicitly record:

```javascript
goldysHistoryRecovery.acknowledgeReconciliation(
  'prior-run-uuid', 'exact-approved-preview-sha256',
  'Private evidence reference; server completion, matching receipts and population reconciliation results'
)
```

This annotates the exact original intent and downloads the updated journal; it preserves its
`OUTCOME_UNKNOWN` state and any original response. The acknowledgement is an operator assertion,
not automated proof or new recovery authorization. Preserve both original and annotated downloads. The returned/downloaded journal contains the
annotation; the earlier in-memory journal remains the original snapshot.
A subsequent explicitly approved invocation still starts with fresh previews. Use one operator tab
and preserve local storage: this guard cannot coordinate other browsers or reconstruct deleted
journals. Compensation requires separately reviewed receipts and fresh compensation previews.

| Client resource | Fixed bound per invocation |
| --- | --- |
| Originals | Exactly thirteen; at most 32 MiB each and 128 MiB total |
| Response body | 8 MiB, enforced while streaming |
| Evidence journal | 2 MiB each; retained scan at most 256 storage keys / 8 MiB; stop if unavailable/full |
| Requests | At most 512, sequential; one active invocation per page |
| Elapsed time | Two hours; checked before each request |
| Individual request | 90-second client deadline; timeout stops with unknown apply outcome |
| Preview age before apply | Less than 60 seconds |
| Claimed committed rows | At most 2,000/request; receipt count matches 25-row batches |

These client limits are conservative stop limits, not an attestation of deployed multipart,
proxy, server, database or heap budgets. A client timeout aborts the local HTTP wait; it does not
cancel or reverse database work. Approval must still bind file hashes/date scope, one mode,
fresh digests/baseline, expected changes/holds, independent controls, deployed binary and finite
operational limits, recovery-specific backup/restore and receipt-bound compensation objectives.
See the [current W1 gates](../plans/lightspeed-minimal-release-2026-12-02/recovery-proposal.md).
A success journal does not establish completeness, projection convergence or business acceptance.

Mocked behavioral verification (no original files, network or database):

```sh
bun test ops/recovery/lightspeed-history-20261126/browser-recovery.test.js
```

After separately authorized execution, independent verification must check exact identities,
values, provenance, old versions, retained metadata, projections and controls. The historical
[verification helper](../../ops/recovery/lightspeed-history-20261126/verify-production.py) performs
production reads and needs its own bounded authorization; this tool change does not authorize it.
