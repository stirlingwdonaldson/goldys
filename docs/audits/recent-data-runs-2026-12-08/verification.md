# Investigation and regression verification

## Reproduction

With the original positive-only parser condition, the sanitized retained-page test
fails with `ConnectorFetchException`: 67 discovered tests, one failure. The failed
case is `retainedPageIncludesUnlinkedObservationsWithoutInventingRecipeIdentity`.
This reproduces the observed 200-row/44-negative source shape. Numeric IDs, row order,
nulls and sentinel values remain measured source evidence; identifying strings are
replaced. The fixture's advertised 710 total is retained. Integration transport uses
an explicitly synthetic 201 total and second page to test complete-capture behavior.

## Focused verification

Parser, connector, PostgreSQL aggregate-evidence, canonical link and recipe-matcher
suites passed after the fix. Tests cover all 200 fixture rows; only 156 positive IDs
are eligible for canonical publication. An additional positive or unlinked final row
is accepted; duplicate negative IDs, changed totals and short final pages withhold
publication. Raw bytes survive, invalid observations retain typed raw-linked failure,
repeated processing creates no versions, and existing legacy negative rows (including
an attached product ID) remain byte-for-byte equivalent as database records.

Product-mapping regressions check 196 nonblank observations (192 distinct stock
codes), raw lineage, preservation of four blank-code rows without mapping, and no
mapping after failed capture validation. An aggregate source check confirmed these
shapes; anonymization preserves repeated codes and names rather than making each
row artificially unique.

## Independent review

A fresh-context reviewer used `docs/agents.md` and the code-reviewer persona. The
review found one required test-isolation defect: a synthetic last-page ID shared the
old test's ID prefix. It was moved to the disjoint `1800999` namespace. Optional
product-mapping coverage was added. Re-review approved the code with no further
findings. The reviewer did not run tests or access production. An evidence-package
coverage gap was addressed by preserving the already observed initial aggregate
snapshot and failed-page metadata in `initial-evidence.json`.

## Full local gate

The full `./gradlew spotlessApply test spotlessCheck --max-workers=1 --offline`
gate passed in 13m 50s: **2,736 tests, zero failures/errors, eight skipped**, across
506 suites (2,728 passed). [Exact counts and skipped cases](full-test-results.json).
The skips are opt-in live CTB, retained CTB/Lightspeed rehearsals and live LLM checks.

The final fixture equality/blank-shape refinement changed only tests, fixture and
documentation after the full suite had compiled. The final affected suites and
formatting were rerun successfully in 55s: **145 tests, zero failures/errors/skips**,
seven suites including the architecture checks. [Exact suites/counts](focused-test-results.json).
The focused selection covered `CtbSaleRecipeLinkParserTest`,
`CtbUnlinkedProductMappingTest`, `CtbConnectorTest`, `CtbAggregatedEvidenceIntegrationTest`,
`CanonicalSaleRecipeLinkServiceTest` and `SaleRecipeMatcherTest`. Production code was
unchanged between the full and final focused runs. The independent reviewer also
approved the refined fixture/mapping assertions without further findings.

Both runs used Java 25 / committed Gradle 9.5.0 and PostgreSQL 16 Testcontainers.
The commands ran with an empty inherited environment, local PATH/HOME and disabled
SFTP/Tanda flags; no source credentials were supplied. Documentation link/static
skill/requirement checks (`python3 ops/agents/check.py`) and `git diff --check` passed.

No frontend behavior changed. No live vendor calls, issued-report revalidation,
production recovery, push, PR, CI, merge or deployment was performed. Source identity,
absence authority and freshness risks in the investigation remain unresolved.
