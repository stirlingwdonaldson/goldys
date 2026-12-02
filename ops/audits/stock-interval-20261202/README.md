# W9 retained stocktake candidate interval — 2 December 2026

The [manifest](manifest.json) is a **NONFINANCIAL feasibility/control artifact** for retained CTB stocktake **41 (4 November) → 45 (24 November 2026)**. These actual dates came from current canonical header metadata with authoritative retained header hashes, in the [aggregate capture](aggregate-evidence.json) at **14:34:13 Melbourne**. The pair was selected because both detail sets already have [original-byte parser rehearsal evidence](../ctb-retained-20261202/README.md). It is **not a semantically validated inventory interval**: same physical scope, snapshot membership meaning, source cutoff instants and compatible valuation are not established. No alternative compatible pair was proved by this bounded investigation.

This implements the bounded W9 control deliverable in the [source feasibility review](../../../docs/plans/incomplete-data-2026-12-02/source-feasibility.md), preserving its missing-input holds. No source movement parser or financial policy is introduced.

## Boundary controls

| Candidate | Business date | Retained pages/rows | Source header value | Retained detail value | Detail − header | Canonical rows absent from retained detail |
|---|---|---|---|---|---|---|
| CTB stocktake 41 | 2026-11-04 | 3 / 420 | 1279.7400 | 1405.2400000 | +125.5000000 | 43 / source value 0.0000 |
| CTB stocktake 45 | 2026-11-24 | 3 / 422 | 49996.9961 | 49996.9951033333358782700 | −0.0009966666641217300 | 27 / source value 507.0000 |

Both headers currently have partial=false and locked=false. These flags and successful parsing do not authorize retiring absent canonical membership or certify complete physical stock. Snapshot 41's material source discrepancy remains unexplained. Snapshot 45's small residual is exposed without applying a rounding tolerance. The saved [raw comparison](../../../docs/plans/incomplete-data-2026-12-02/stock-raw-comparison.json) supplies dated detail hashes/values/membership observations; this task did not re-read payload bytes or establish that those membership counts remain current. Header and detail snapshots are separate dated evidence, not a new atomic source snapshot. Input file hashes bind their provenance.

## Recorded purchase and waste controls

The query keeps the opening date, strict interior (5–23 November), and closing date separate. A 20-calendar-day distance does not choose whether either boundary day's movements belong inside. The source cutoff instants are null. All values below are recorded source-value controls, with tax/currency/accounting meaning unapproved.

| Calendar control bucket | Invoice headers / recorded amount | Invoice lines / recorded amount | Waste lines / recorded source cost |
|---|---|---|---|
| Opening date, 4 November | 25 / 29126.1800 | 105 / 27633.6900 | 4 / 48.5500 |
| Strict interior, 5–23 November | 135 / 89913.4100 | 633 / 85931.1300 | 314 / 2884.1960 |
| Closing date, 24 November | 11 / 5701.5300 | 34 / 5583.0800 | 13 / 39.4200 |

Interior invoice observations span 19 dates; waste observations span 17. No observation on a date does not establish no waste. These selected invoice populations have zero missing header amounts, unlinked suppliers, unparented lines or negative headers; waste has zero missing source costs. That does not prove complete source populations, correct line/header reconciliation or absent credits. Header/line amounts differ and must not be added together or treated as interchangeable receipts. Invoice date is not receiving date. Heterogeneous stock quantities are deliberately not summed.

## Remaining source and business gates

The manifest separately holds receipts/delivery dates and inventory inclusion; inbound/outbound transfers and location matching; returns/credits; source-qualified stock identity and effective pack/UOM conversions; source/header discrepancies and membership replacement; boundary instants; complete waste/other-use observations; external populations and compatible physical scope. Source capture approval is separate from local evidence preparation.

Valuation method, unit-cost meaning, currency, recoverable tax, movement and waste accounting treatment need approved accounting decisions after source feasibility is demonstrated. No consumed COGS, stock variance, food-cost ratio, departmental allocation or daily interpolated balance is calculated. Those outputs remain explicitly null. No food=BOH assumption is made.

## Reproduce and check

Offline build and lightweight tests:

```sh
python3 ops/audits/stock-interval-20261202/build_manifest.py > /tmp/stock-interval-manifest.json
python3 -m unittest discover -s ops/audits/stock-interval-20261202 -p 'test_*.py' -v
```

The committed manifest was generated from the captured evidence. The five tests pass: exact unadjusted residuals/financial holds, changed-boundary rejection, read-only/isolation guards, preservation of unobserved buckets and saved-output parity.

A future explicitly authorized production aggregate refresh uses `python3 ops/audits/stock-interval-20261202/capture.py`; it emits JSON to stdout and does not overwrite any artifact by itself. It uses the existing [audit helper](../historical-coverage/audit.py): forced default read-only, BEGIN REPEATABLE READ READ ONLY, 30-second statement/1-second lock/15-second idle timeouts and rollback. Fixed queries select only aggregate controls and already selected boundary metadata/hashes; no payload, invoice identity, supplier name or private row is exported. Rebuild/review the manifest after refreshing; changed boundary dates fail closed.

No production writes, replay, membership retirement, source pulls, migrations, policy changes, environment/credential reads, Compose operations, push, merge or external communications occurred. Initial sandbox Docker access was denied; the same bounded read-only metadata/control captures subsequently passed automatic escalation review. No approval rejection was bypassed. No private files were newly created. Backend/frontend suites and current source/parser acceptance were not rerun for this isolated Python/evidence artifact. Material risk remains that plausible recorded amounts can hide incompatible boundaries and missing movements.
