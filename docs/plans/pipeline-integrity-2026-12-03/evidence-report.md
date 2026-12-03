# Retained-source verification

Only committed, approved fixtures were read. No environment files, credentials, production database, production stack or external source systems were accessed. GitHub was read only for the required repository preflight.

## Executed baseline checks

Environment: Temurin Java 25.0.4.1, Bun 1.4.2, committed Gradle 9.5.0 wrapper; isolated clone at /tmp/goldys-pipeline/verification.

`./gradlew test --tests '*LightspeedSaleItemCsvParserTest' --tests '*LightspeedHeadlineSalesIntegrationTest' --tests '*LightspeedReceiptEvidenceIntegrationTest' --tests '*ReportingRealWeekIntegrationTest'`

Passed: 81 discovered tests, 80 executed, 1 optional parser test skipped. Included 49 architecture checks. Evidence: baseline-evidence-results.json. PostgreSQL tests use repository Testcontainers PostgreSQL 16 configuration.

`LIGHTSPEED_EVIDENCE_CSV=src/test/resources/fixtures/lightspeed/separated-feeds/minimal-goldys-financial-2026-10-26-to-11-01.csv ./gradlew test --tests '*LightspeedSaleItemCsvParserTest.measuresRetainedReportCoverage'`

Explicit optional-test execution passed: 9,405 received rows -> 9,405 distinct parsed receipt lines, zero parser failures. This environment variable was set directly to the committed fixture; no existing private value/environment file was read. This measures parser acceptance, not general live completeness or canonical publication.

## Independent file controls

Python standard-library CSV/Decimal measurement of committed files, compared with documented fixture controls:
- Five historical repair files: 7,461 rows, no duplicate or blank receipt-line IDs, no missing gross/net/tax/quantity fields. Individual file counts 1,548 / 1,131 / 2,726 / 1,399 / 657.
- Completed week 26 October–1 November 2026: 9,405 rows and IDs, gross 156,695.57, net 142,516.63, tax 14,178.94, quantity 10,194; 7 negative-gross and 378 zero-gross rows. Matches separated-feeds/VALIDATION.md controls.
- Full counts, monetary totals, missing-field counts and SHA-256 digests: source-measurements.json. First exploratory numeric pass rejected comma-formatted numbers; completed measurement handles documented comma formatting and uses Decimal.

## Pipeline scope and limitations

LightspeedHeadlineSalesIntegrationTest preserves incoming bytes, projects seven dates totalling 156,695.57, preserves correction history, and tests duplicate delivery. LightspeedReceiptEvidenceIntegrationTest checks 9,405 financial lines and mapping evidence, held associations, replay and unchanged raw bytes. These executed fixtures exercise real retained evidence inside disposable local state.

ReportingRealWeekIntegrationTest exercises 1,034 CTB source rows and 107 waste observations with qualified report output, but seeds source/resolved tables directly and a placeholder raw row. It is not an end-to-end parser/raw-ledger acceptance test. It does not establish live source population or approved identity/valuation policy.

The retained sample documentation records unresolved screen-vs-export counts, source boundary/completeness limits, CTB blank identity, and multiple-adjustment semantics. No fixture is promoted to universal parser reliability, live acceptance or production readiness. Synthetic malformed/truncated/replay regressions are reported separately by implementers.

## Historical and CTB controls executed

`./gradlew test --tests '*LightspeedHistoricalRepairIntegrationTest' --tests '*CtbSaleItemParserTest' --tests '*CtbUncodedModifierTest'` passed: 79 tests, zero failures/skips (8 historical repair, 10 CTB parser, 12 uncoded modifier, 49 architecture). The bounded five-file preview validates all 7,461 rows against hardcoded independent file hashes/counts and holds none; preview writes no canonical facts. Synthetic recovery states separately test actual application, correction and history guards.

CTB retained pages contain 200 + 6 = 206 rows (206 unique report-local IDs), matching advertised total 206. One row has no stock code and remains held; no amount is missing. Raw source amount sum is 49,115.2799, not an approved business total. These measurements are in ctb-source-measurements.json. The parser accepts the 200-row first page structurally, while the unidentified row yields no source fact or resolved total. Positive publication tests that fill its identity are synthetic, not source discovery.
