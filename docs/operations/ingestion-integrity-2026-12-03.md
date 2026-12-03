# Ingestion integrity corrections — 3 December 2026

Local implementation for database-review findings F4–F8. This is not a deployment,
production repair or source completeness certificate.

## Payment replay (F4)

`app.lightspeed-payments-replay=true` now fails startup with `PAYMENT_REPLAY_WITHHELD`
before reading any historical raw payload. Direct payment `backfill` calls also fail
before parsing or writing; the failure carries the exact raw UUID. Leave the flag
unset/false. Ordinary newly received payment ingestion remains available.

The historical A → B → A path lacks an observation receipt/order contract. Replaying
older raw bytes cannot establish that A should replace B. No payment identity,
business-date interpretation or canonical temporal policy changes. Recovery of missing
payments requires a separately reviewed, bounded recovery procedure; this change does
not restore missing history. A failed replay and its retry leave canonical history
unchanged. Existing canonical evidence is not repaired automatically.

## Pull admission and interrupted runs (F5)

Under the existing source advisory admission lock, admission selects the oldest RUNNING
run matching the registered pull's source **and connector name**, irrespective of newer
terminal polls or pushed file runs. A running SFTP poll also does not block a distinct
pull. There is no elapsed-age expiry: even an old RUNNING pull holds admission until
terminal completion. This avoids treating a slow active worker as crashed.

The existing startup recovery appends `RUN_INTERRUPTED` failures and terminalizes
RUNNING rows. Its precondition is a single active application process: stop/drain old
writers fully before starting a replacement. Overlapping app deployments could
incorrectly terminalize another process's live work and admit overlaps. No distributed
worker lease or multi-instance recovery guarantee is introduced. Dedicated CTB detail
backfill and recipe refresh runners retain their existing execution paths; this change
does not coordinate shared sessions across every independently invoked runner.

## Retained CTB evidence and outcomes (F6–F8)

Original bytes are retained before shape/domain validation. Raw-aware stocktake,
wastage, legacy recipe-cost/ingredient and sale-recipe parsers replace parser failures
with a generic classification and exact raw UUID, dropping source messages and causes.
Revenue and regular sale-item parsing are sanitized where the caller knows the raw UUID.
The runner can persist/report/log these exceptions without serializing nested source
exceptions. This is a bounded CTB evidence-boundary fix, not a universal sanitizer for
all connectors or arbitrary downstream canonical failures.

Detail-backfill header/detail loops require stable advertised population and the exact
expected row count per page. Early emptiness, short/overfull pages, changed totals and
250-page exhaustion fail with `CONNECTOR_TRUNCATED` and the retained page UUID. Header
identities must be valid and unique across the collected list. Independent datasets
continue after a classified failure; retained independent work yields a PARTIAL run,
which does not mean source completeness or published financial readiness. Valid empty
arrays with zero advertised population and complete multi-page delivery remain valid.

`Revenue/SearchRevenues` requires array `data` and a nonnegative integral `totalCount`
within Java integer bounds. Missing/wrong-type data cannot become successful emptiness.
The revenue parser accepts an explicit empty array and rejects malformed or absent data.
The revenue pull checks stable totals and exact expected delivered rows on every page,
before applying its watermark filter. Its parser emits one output for every data-array
entry or fails the page; no source rows are silently skipped. No daily totals publish
until the complete advertised population is received. Empty arrays with positive totals,
short/overfull pages, changing totals, repeated `revenueId` values within/across pages
and cap exhaustion fail with `CONNECTOR_TRUNCATED`
and the exact retained page UUID. Independent datasets still continue; only explicit
zero-population emptiness is successful.

## Evidence and verification limits

Schema decisions follow [source access](../connectors/source-access.md): the retained
revenue sample is `backend/src/test/resources/fixtures/ctb/revenues_sample.json`
(two observed rows with array data and totalCount), while stocktake observed page
semantics and accepted byte-identical repetitions are documented in the 3–4 November
section. No new source/schema contract is inferred from synthetic failure tests.
Retained-source compatibility checks parse 2/2 revenue rows, 30/30 stocktake headers
and 443/443 latest-stocktake lines; these denominators are only those retained samples.
The new malformed-input/pagination fixtures are synthetic and test validation,
diagnostic safety, page bounds and outcomes. Complete upstream populations were not
remeasured. No source
system was contacted and no credentials or production database were accessed.

No migration is required. Rollout must keep replay disabled and fully stop old writers
before replacement startup. Push, merge, deploy, production inspection/repair and any
new recovery procedure require separate approval. Full integrated verification and
fresh-context review belong to the orchestrator's final gate.
