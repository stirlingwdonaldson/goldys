# Historical reporting acceptance: bounded regression matrix

Scope: W10 in [the programme plan](../../../docs/plans/incomplete-data-2026-12-02/README.md), under [PRD reporting](../../../docs/prd.md) and [SRS RPT-001/002](../../../docs/srs.md). This is a test and capability inventory, not operational acceptance of recovered history. The historical API matrix and trust tests passed in the coordinated focused run. Seven output-comparison tests and all fifteen frontend workbook tests passed after correcting a DST fixture instant and Node fixture-path loading. Final full-suite/browser results are recorded in the programme handoff.

## Supported regression matrix

| Window / condition | Regression and assertion | Evidence boundary |
| --- | --- | --- |
| Pre-CTB year boundary, 25–31 December 2023 | PG16 weekly HTTP result: seven supplied dates, values, units, inclusive boundaries | Synthetic resolved rows; does not certify CTB first-use or historical completeness |
| Leap day, 26 February–3 March 2024 | Same real semantic pipeline; outside-window 9,999 sentinels excluded | Source-supplied dates only |
| Melbourne DST end, 1–7 April 2024; start/month boundary, 30 September–6 October 2024 | Exactly seven date-only observations; no timezone date shifting | Does not test ingest timestamp attribution (existing trading-date tests own that) |
| 2025 recovery / 18 July, 14–20 July 2025 | Partial week: 50 observed subtotal, zero on Wednesday, Thursday absent/null | Not a replay or comparison to recovered source bytes |
| Year boundary, 29 December 2025–4 January 2026 | Full week subtotal 60 | No annual target allocation inferred |
| 23–29 November 2026 | Partial observations and known zero retained | Not accepted as complete live reporting |
| Every historical window, single zero day and arbitrary three-day range | Direct shared metric queries preserve inclusive buckets and missing-period metadata | Demonstrates existing reusable calculation capability, not a delivered reusable report UI/export |
| Source change inside each window | LIGHTSPEED first four supplied dates, CTB last three; known totals stable | Does not prove historical cutover policy or mappings; source notes remain qualified |
| Default date and explicit current week | Fixed Melbourne instants at both DST changes and New Year; default selects last completed week; explicit current-week headline note retained | Clock fixture, not an assertion that today's source population is complete |
| Limits | 13 weeks returns 13 and exact final Sunday; 0/14/52 reject; Friday 18 July start rejects | Weekly API remains Monday-based; no silent truncation |
| Permissions | Unauthenticated historical request rejects; owner grant removal after login rejects | Existing table-driven authorization; does not invent manager grants |
| Response / workbook agreement | All four committed backend response baselines checked by backend output comparison and read directly by workbook tests; every daily/weekly value, unit, status, date and material field note preserved | Synthetic backend response fixtures, not independent production financial reconciliation |
| Existing workbook limits and text safety | Existing 13-week/all-field workbook assertions, literal formula-looking text and XML escaping retained | Workbook serialization only |

## Reusable arbitrary-range capability and remaining delivery

`MetricQueryController` (`POST /api/metrics/query`) accepts the existing typed metric/range/grain contract and authorizes required operands. `MetricQueryService`, `SalesMetricExecutor` and `GrainAggregator` already compute inclusive daily or total observations and coverage. This is the unblocked shared calculation seam for single-day, partial-week and bounded arbitrary-date reporting. `WeeklyReportService` uses that semantic layer rather than a separate sum in the exporter.

The registered relational query surface (`POST /api/query/plan`) provides bounded, parameterized analytical plans, operand permissions and source/coverage/limit notices. Saved query/dashboard configurations are reusable definitions; they refresh data and are not immutable issued reports. The data explorer browses evidence; it does not establish a reusable financial report definition. Source-qualified historical rankings are being covered in their own programme slice; this inventory does not duplicate that work.

A narrow fixed observed-actuals report and matching CSV are now implemented locally at `GET /api/reports/actual-observations`: explicit inclusive 1–366-day windows, with sales net/GST/gross, recorded payments and invoice purchases. It retains shared semantic DAY/TOTAL results and provenance under one authorized repeatable-read snapshot. The weekly page has a separate URL-addressable date selection; CSV exports the exact fetched response. This is a live reusable definition, not custom saved definitions, full financial reporting, an Excel replacement or issued versions. General arbitrary-range reporting beyond these five rows remains delivery work. Compose inclusive nonoverlapping windows through shared semantic calculations; do not sum or average weekly percentages. There is no approved daily allocation for weekly targets, so arbitrary-range actual observations can proceed while arbitrary-range target comparisons need a defined business contract. Do not reinterpret a Friday-to-Thursday selection as a Monday weekly report. Date windows alone do not establish source completeness, comparable cost/tax bases, or approved classification changes.

Issued versions/corrections remain existing issue 237, blocked on the report contract. This test slice adds no snapshot store, delivery recipient policy, scheduling or sending.

## Acceptance still requiring independent evidence

- Mixed-range source metadata bug corrected locally: `TrustService.trustFor` now retains a single authority only if every observed state names the same nonnull source. Derived calculations likewise clear authority when operands differ or are unknown, preserving the existing worst trust/freshness choice and timestamps. Unit regressions cover same/different/unknown/empty sources; the historical API matrix requires mixed ranges to state unknown authority rather than the first source. Focused regressions passed; this is not accepted live source reconciliation.
- Snapshot 41/45 source comparisons, exact 18 July source recovery and historical mapping transitions need the corresponding source/reconciliation evidence. Synthetic rows cannot accept them.
- The final observed cutoff must be measured when live acceptance runs. This dated matrix does not freeze the cutoff or certify today's totals.
- Actual COGS, labour/prime cost, complete purchases and stock variances await their source and business contracts. Existing unavailable/qualified states must remain visible.
- Browser acceptance of exact API values, source labels, field qualifications and export downloads is a separate coordinated UI check. Workbook fixture parity alone cannot certify the browser or live API-to-download flow.
- Run the edited integration and output-comparison tests on PostgreSQL 16, Java Spotless, and required serial backend/frontend gates after the rehearsal releases the test slot. No production access, source pulls, deployment or publishing is part of this slice.

## Additional review and execution

Independent review found no actionable issues in the observed-actuals slice. PostgreSQL HTTP parity initially compared an in-memory decimal JSON node with a deserialized HTTP numeric node; the assertion now compares both through HTTP-equivalent serialization. This changes the test representation, not figures. Final execution results are recorded in the programme handoff.
