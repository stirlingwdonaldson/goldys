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

Run `MISSING` for all files, verify all 41,743 original rows are unchanged, then run `CORRECTIONS`.
Verify the 369,517 missing identities, exactly fourteen successors, original-byte provenance,
all financial values, old histories, retained metadata, daily projections and merchandise queries.
Expected 2025 totals after corrections: quantity 454,317; gross sales 6,440,790.38; tax 583,412.68.
Leave 28 January and 25 December 2025 unobserved; absence is not proof of zero sales.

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

For an owner session, the [browser runner](../../ops/recovery/lightspeed-history-20261126/browser-recovery.js)
selects all thirteen original CSVs, validates hashes, previews every file before the first mutation,
then runs bounded missing/correction requests and empty retries. It keeps session credentials in
the browser and downloads a result JSON. On a failed request, stop; restart with fresh previews.
After completion, [verify-production.py](../../ops/recovery/lightspeed-history-20261126/verify-production.py)
uses only read-only production SQL to independently check exact identities, values, provenance,
old versions, all retained metadata, projections, annual totals and historical product quantities.
Private before/after evidence is stored under `/tmp/goldys-history-operation-20261130/`.
