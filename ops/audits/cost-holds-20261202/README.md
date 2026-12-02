# CTB historical source-cost holds — 2 December 2026

This bounded read-only review manifest implements the W5 local evidence slice in the
[programme plan](../../../docs/plans/incomplete-data-2026-12-02/README.md). It changes no
reporting eligibility, mappings, parsing or financial behaviour. The private manifest
preserves native source identity **and business day**, rather than grouping one
product across a date range. Missing site/code identities are held separately per
canonical version; names never establish identity.

## Observed evidence

The [aggregate snapshot](aggregate.json) covers 8 July–1 December 2026 and contains
21,003 current CTB facts grouped into 20,999 source-identity/day entries. There are
8,007 zero-unit/nonzero-quantity facts (8,003 identity-days), 16,502 classification
holds (16,498 identity-days), 8,010 V112 unsupported-cost facts (8,006 identity-days),
three unsupported-sign facts, and eight selected-source/scope/totals and tax/basis
held facts (four identity-days). No missing cost, arithmetic, negative-unit-cost or
missing-native-identity hold was observed. Holds overlap and must not be added.

The query runs in one repeatable-read read-only transaction through the existing
[historical audit helper](../historical-coverage/audit.py): default read-only on,
30-second statement, one-second lock and 15-second idle transaction timeouts. The
initial sandbox attempt could not reach the Docker socket; authorized escalation
then completed the SELECT. Neither attempt accessed environment files or credentials.

## Reproduction and private output

From the repository root:

```sh
python3 ops/audits/cost-holds-20261202/manifest.py \
  --from-date 2026-07-08 --to-date 2026-12-01 \
  --private-dir /tmp/goldys-cost-holds-NEW \
  > /tmp/goldys-cost-holds-aggregate-NEW.json
python3 -m unittest discover -s ops/audits/cost-holds-20261202 -v
```

The inclusive date range is limited to 366 days and the fact population to 50,000.
SQL reads at most 50,001 rows; the extra row causes rejection before manifest
construction, never a successful truncated artifact. Narrow the date range on rejection.

The directory must be new and beneath `/tmp`; the script creates it mode 0700 and
its individual manifest mode 0600. Do not copy this directory or individual records
into Git, PR text, logs or shared artifacts. The observed final private evidence is
`/tmp/goldys-cost-holds-20261202-bounded/manifest.json`. It contains source-qualified
native identities, day, canonical version/raw/source references, retained measures,
applicable policy candidates and resolved eligibility. Normalized product name keys are retained privately only to explain existing alias
matching; they establish no cross-source identity equivalence. Policy evidence selects
only revision ID, scope, source, entity key, effective date and sales nature; actor and
free-text reason fields are excluded. No customer, person or invoice details are
selected. Publish only reviewed aggregates and hashes.

[SQL](manifest.sql) repeats V112 cost predicates and alias scope/gross/quantity gates;
classification and net basis use existing `resolved_reporting_sales`, whose V110
policy selection is authoritative. Policy candidates include both native and fallback
policies for evidence, not instructions to approve either. The manifest keeps tax or
selected-source basis, classification, missing cost, zero source cost, arithmetic,
signs and scope holds separate. A V112 catch-all retains any remaining unsupported
combination. Null measures remain null and explicit zeros remain zero.

Each identity/day digest binds all its facts, references, measures and the selected fields of applicable
policy candidates. The overall digest binds sorted groups, exact date range, executed
SQL hash, script hash and read-only snapshot metadata. Input order does not alter the
fact/group binding; a fresh snapshot intentionally changes the overall binding. A
changed baseline requires a fresh review. Tests cover missing versus zero, signed
returns, zero-quantity sign mismatch, cent tolerance, overlapping holds, day/native
identity boundaries and tax/cost/policy/version/range-binding invalidation.

## Remaining holds and verification limits

Five Python tests passed. No application code changed and no Gradle/Bun suite ran.
This measures retained current observations only. The absent 18 July detail,
independent source population, first use, historical scope equivalence, tax/accounting
acceptance and owner classification approval remain unavailable. No observed date is
certified complete; source zeros must not be filled from current recipes. No source
pull, mapping write, production mutation, migration, publication or deployment occurred.
