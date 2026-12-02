# Next-phase committed controls — 2 December 2026

This directory joins existing committed aggregate evidence into one bounded review
artifact. It makes no source/database connection, reads no original export or
private archive, and implements no application mutation. The
[control dossier](../../../docs/plans/incomplete-data-2026-12-02/control-dossier.md),
[retained-evidence assessment](../../../docs/plans/incomplete-data-2026-12-02/retained-evidence.md)
and [invoice repair design](../../../docs/plans/incomplete-data-2026-12-02/invoice-repair-design.md)
state the remaining gates.

## Reproduction check

From the repository root:

```sh
python3 ops/audits/next-phase-controls-20261202/build.py --check
python3 -m unittest discover -s ops/audits/next-phase-controls-20261202 -p 'test_*.py' -v
python3 -m unittest discover -s ops/audits/lifetime-coverage -p 'test_*.py' -v
python3 ops/agents/check.py
```

Without `--check`, the builder regenerates only [dossier.json](dossier.json).
[input-lock.json](input-lock.json) pins all input bytes. A changed file fails
closed, including whitespace-only changes. The output digest binds inputs,
the builder's own bytes, dated cutoff and every output field. It is local integrity
evidence, not a signature, source authenticity proof or apply token. Do not edit
the lock to force a passing result; review and regenerate a new dated assessment.

The existing lifetime inventory is imported and rebuilt with its original lock;
the complete result must equal the committed historical baseline. During local
preparation this exposed a continuation-link addition to the historical plan README.
The coordinator restored the original historical README bytes, recovering its pinned
hash, instead of repinning old evidence. The historical lock and baseline are unchanged.

### Reviewed live-procedure repin

The integrated operator change `0e672258` updates the live
`docs/operations/lightspeed-history-recovery.md` and
`ops/recovery/lightspeed-history-20261126/README.md` procedures. Their changes require
one explicit browser mode, preserve stop/receipt evidence and mark the old endpoint
limitations and candidate counts as dated. Review confirmed that the selected file
scope, sale-closed date basis, annual figures, missing monthly controls and absent
28 January/25 December dates remain unchanged. Only these two procedure-document
hashes were explicitly repinned, then the dossier was regenerated. No historical
aggregate, manifest, inventory lock, baseline or observed result was repinned.
The generated difference is limited to those input hashes and the assessment digest;
all population observations and held states remain identical.

## Offline behavior check

Six dossier tests verify reproduction, exact preservation of absence observations,
populated incomplete months and unknown inception, separate pending-current-feed
state, failure on byte changes or mismatched controls, and the distinction between
raw receipts and canonical/external parity. The fourteen existing inventory tests
exercise its date, unknown, stale, malformed and reassessment rules. Test data comes
from copied committed inputs; no payload or application replay runs.

The dossier's per-file rows retain selected hashes, byte lengths, source-observed
dates/site, signed quantity/net/tax/gross, monthly canonical observations where
available, dated correction candidate counts and named independent-control gaps.
All thirteen scopes remain held. `external_expected_population: null` means
unknown; a selected CSV's row count is its observed population only. The 31 December
2023 selected-day canonical population is unavailable from the monthly aggregate;
December's month count is deliberately not substituted for that day.

## Limits

The assessment uses dated snapshots only. Later OpenTable receipt totals and earlier
canonical totals are retained as separate snapshots and never subtracted into a
missing-population estimate. Recipe lineage parity is bounded to the retained
complete composition groups. Missing controls, parsers, production resource limits,
current counts and operator approval cannot be supplied by running this builder.

No backend/frontend suites, source capture, production read, private export read,
recipe replay, invoice apply, push or external publication is included. A complete
gap dossier does not make a recovery approval packet complete.

## Main integration review — 2 December 2026

Integration with main at `b933d7b9` reviewed the two live procedure inputs again.
PR #294 added standalone operator delivery instructions, clarified that MISSING
invocation can apply data, and linked its separate recovery approval packet. The
operator README also retains the later unknown-outcome reconciliation guidance.
Only those two procedure hashes and the resulting assessment digest are updated.
An exact comparison confirmed every other dossier field, historical observation,
unknown value and publication hold is unchanged. The original lifetime inventory
lock and historical README remain byte-identical. This is an integration repin,
not a fresh production assessment or recovery authorization.
