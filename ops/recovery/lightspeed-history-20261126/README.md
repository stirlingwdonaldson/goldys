# Lightspeed historical recovery rehearsal

This is a **local-only rehearsal**, not a production import command. It targets only
`127.0.0.1:54339/history_rehearsal` with synthetic local credentials. No URL argument
or production apply mode exists. Run it with a sanitized environment. Original
exports stay under `/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads`.

The input comparison and hashes are in `/tmp/goldys-history-comparison-20261126`.
Private outputs and baseline are in `/tmp/goldys-history-rehearsal-20261126`, mode 0700.
Do not commit baseline rows, original exports, executable application archives or logs.

## Scope and checks

- Thirteen hash-checked original CSVs, 411,260 unique receipt-line identities.
- Read-only production snapshot: 41,743 current Lightspeed lines in 2025 or 31 December 2023.
- Missing-only scenario: 369,517 new lines; every existing row must remain byte-for-byte
  equal as PostgreSQL JSON, including financial facts and metadata.
- Separate correction scenario: only the fourteen reviewed identities, with exact current
  baseline checks. Change quantity, gross amount and tax; retain all other observed fields.
  The canonical writer supersedes old versions and inserts successors. Repeat must add no versions.
- Verify raw bytes, unchanged originals, duplicate identities, interrupted-run resume, full retry,
  annual controls, daily projections and historical parma quantities through `resolved_sale_line`.
- Ten existing product-name differences remain separate from financial corrections. Do not
  silently rename products merely to make name-based controls match.

`RehearseHistory.java` invokes the deployed parser, `IngestionService`,
`LightspeedSaleItemIngestService.input`, canonical `recordMissing` writer and daily projector.
Stage completion is written once per completed file, outside the small canonical batches.
`RehearseCorrections.java` invokes the canonical writer for separately reviewed corrections.
`verify.py` independently compares every resulting current financial row to the original CSVs.

The fixture copies only canonical sale-item rows, not authentication, configuration or raw
payloads from production. Its historical raw references therefore intentionally lack their
payloads **in this local fixture**. The rehearsal temporarily drops that foreign key to load
baseline rows, then restores it `NOT VALID`; new recovery rows must reference real locally
stored original bytes. This fixture procedure is never appropriate against production.

The classpath is the deployed application archive's extracted `BOOT-INF/classes` and
`BOOT-INF/lib/*`, plus the compiled harness classes. All scheduled jobs are disabled in the
harness, along with the unrelated startup projection seeder; selected projections run explicitly.
The import uses four workers with distinct identities and 25-row transactions. Resume skips keys
already present; the full second pass still exercises `recordMissing` for every source row. No source APIs, payment joins, source transaction
changes, report/schedule changes or OpenTable operations are involved.

## Production proposal and remaining gates

1. Confirm site/company context or explicitly accept the bounded site-96181 qualification.
   Earlier validated feeds use 96181; a read-only check also found 35 retained receipt-evidence
   batches declaring 96181 / Goldy’s Tavern. These declarations are not independent upstream
   company/name association proof. `browser-evidence-prompt.txt` lists the remaining source checks.
2. Preserve the original observed sale-closed dates. Date-only exports cannot reconstruct the
   02:00 trading boundary. Do not invent timestamps or claim daily trading-date reconciliation.
3. Obtain explicit production upload/recovery authorization, naming these hashes and date ranges.
4. Use an authenticated guarded operation, not ordinary upload or an extra application process
   connected to production. The existing recovery runner expects JSON envelopes, while these
   originals are direct CSV; it is not a ready-made production execution command.
5. Persist original bytes first. Freeze a fresh full-field baseline digest and missing-ID set;
   abort on changed existing facts/site conflicts. Recover only approved missing IDs in bounded,
   resumable transactions. Report partial progress honestly until the entire file is verified.
6. Review the 14 quantity/amount/tax corrections separately. Preserve existing metadata and
   bitemporal history. Do not infer unit costs/prices from corrected extended quantities.
7. Rebuild affected projections; compare every identity and financial value, totals, product-name
   exceptions and historical product queries. Keep qualifications for blank product codes,
   unknown receipt/category metadata on new lines, absent monthly controls and date semantics.

The endpoint limitation described by this 26 November rehearsal was later superseded by the
receipt-enabled manifest operations. The current [operator runbook](../../../docs/operations/lightspeed-history-recovery.md)
owns those contracts and approval gates. This older local harness remains historical evidence;
it does not authorize recovery or certify production permissions, live limits or concurrent ingestion.

## Explicit browser mode and stop evidence

Loading `browser-recovery.js` performs no requests. A separately approved owner operation invokes
`await goldysHistoryRecovery.run('MISSING')` **or**, with separate correction approval,
`await goldysHistoryRecovery.run('CORRECTIONS')`. The mode is mandatory and never changes during a run.
All thirteen original hashes are required. Fresh previews, strict response/receipt checks and
finite client budgets apply. Every failure stops further requests and attempts an evidence download;
partial committed receipts and unknown apply intents remain in browser local storage and memory.
Never interpret an HTTP timeout or lost response as a rollback. Discover all committed receipts
and reconcile before a new invocation; the tool does not retry failures automatically. A durable
same-file/mode hold survives page reload until an explicit acknowledgement names the prior run,
approved digest and receipt-reconciliation evidence. The original unknown intent remains retained.

See the [browser operator instructions](../../../docs/operations/lightspeed-history-recovery.md#browser-operator-tool)
for exact limits, private evidence preservation, explicit retry behavior and the receipt-discovery
procedure. Mocked checks run locally with:

```sh
bun test ops/recovery/lightspeed-history-20261126/browser-recovery.test.js
```

## Observed results — 26 November 2026

Both rehearsal processes exited 0 against PostgreSQL 16 using deployed application code.
The resumed missing-only run and full retry took 444 seconds after 44,228 lines had already
been committed by interrupted local attempts. This is not a production runtime estimate.

| Check | Observed result |
|---|---:|
| Missing lines inserted, including resumed work | 369,517 |
| Existing rows unchanged in missing-only scenario | 41,743 |
| Additional rows on full retry | 0 |
| Separate corrections creating new versions | 14 |
| Extra versions on correction retry | 0 |
| Final current identities | 411,260 |
| Financial/date mismatches against original exports | 0 |
| Recovered/corrected rows with verified original-byte provenance | 369,531 |
| Original CSV checksums unchanged | 15 / 15 |
| 2025 quantity after corrections | 454,317 |
| 2025 sales including tax after corrections | 6,440,790.38 |
| 2025 tax after corrections | 583,412.68 |

Daily projection totals match canonical totals. The actual `MerchandiseHistoryQuery.products`
service returned seven parma-related names across eleven metadata groups. Quantities were:
Parma 11,000; Chicken Parma 4,986; Eggplant Parma 3,262; $20 Parma Special 2,285;
$20 Eggplant Parma Special 373; F - Parma Sanga 145; No Parma Sauce 534. These are
source product quantities, including signed adjustments, not a single inferred meal total.
The sauce modifier must not be counted as a meal.

The ten preserved name differences are Ginger Beer versus Ginger Beer (Postmix): six pot,
three pint and one jug lines. They produce six name-group control differences, but no
receipt-line financial difference or annual discrepancy. No rename was silently applied.

2025 exports contain 363 observed dates. Neither 28 January nor 25 December has exported
lines or retained current/superseded daily, product or line facts. Closure remains unconfirmed;
absence alone is not a zero-sales observation. The additional 31 December 2023 export has four lines.

A fresh read-only SHA-256 of the complete affected production rows matched the original
snapshot after the rehearsal: `607bab23504b90e07fd493758be6b2db37b8bf6f6ba80d0a784fceabd82d7783`.
No affected production fact changed during this work.

Detailed private evidence: `result.json`, `correction-result.json`, `verification.json`,
`proposal.json` and `production-readonly-check.json` in the private output directory above.
The proposal binds original file hashes, the missing-ID manifest hash, full baseline hash,
and fourteen separate version/value preconditions. It is not an executable production command.

Verification also included a negative check rejecting an arbitrary production/apply argument
before application startup. Ripwire reported no pre-existing-code regressions; it flags the
new orchestration mains' length. That is a conscious local-rehearsal limit, not a production
service design. Full backend/frontend suites and live browser/AI flows were not run: no
application source changed. Production permissions, request limits, ongoing-ingestion contention,
complete recipe/cost projections, monthly controls and the source qualifications remain unverified.
