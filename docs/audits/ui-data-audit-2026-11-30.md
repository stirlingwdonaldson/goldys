# UI and data audit — 30 November 2026

Implementation baseline: `95b28255` (rebased from `8fde007e`). The attached owner audit was reviewed in a
grill-me interview. The owner approved consistent local information controls,
visible material statuses, evidence-backed data diagnosis, contextual purchase tax,
recorded answer provenance, and owner-editable venue details. Reporting-day policy
is excluded and is supplied by merged PR #288. No production operation is part of this change.

## Findings and acceptance limits

| Concern | Evidence and finding | Change / remaining action |
| --- | --- | --- |
| Repeated coverage boxes and explanatory disclosures | Shared `DataQualifications` rendered whole notice lists; reading instructions occupied separate page blocks. | Keep a specific visible consequence and use an accessible local information control for explanation. Incomplete observations retain their existing preference and URL-backed evidence sheet. |
| “Provider not recorded” on every legacy conversation | Conversation cards and messages called `ProviderLabel` without arguments; legacy persistence and DTOs lacked provider/model fields. | Persist response model and the generating adapter's provider per new answer; wire transcript, latest-answer summary and live answer. Unknown history is not backfilled. Pi already persists provider/model in native message snapshots and remains unchanged. |
| WET warnings on all invoice lines | `InvoicePurchaseBreakdown` counted every null WET as missing. CSV ingestion explicitly supplies null category and no WET amount; PDF enrichment is independent. | A blank amount with unknown applicability no longer means missing WET. Preserve recorded amounts, including zero and credits. Exact source categories can distinguish wine and explicitly non-wine categories; unrecognized/absent categories remain unknown. No product/supplier-name guessing or parser changes. Supplier detail is capped at 50 lines with a visible count and link to the invoice browser. |
| Empty stock counts in the selected period | The audit screenshot selects 1–30 November. The retained [stock-count investigation](ctb-stock-cogs-2026-11-03/README.md) found its latest source stocktake dated 26 October. | Counts are dated observations; an empty November filter does not establish missing ingestion or zero stock. Inspect a wider range and current connector failures. This historical sample does not prove the source is still unchanged on 30 November. |
| Inventory coverage | That investigation recovered 23 stocktakes / 8,575 count lines and held seven stocktakes because unique-row populations disagreed with advertised counts. | Retain the population guard. Source reconciliation is needed for held counts; repeated rows cannot certify completeness. No new ingestion/replay was run in this task. |
| Food cost percentage and stock variance | Retained source observations establish purchases, counts and some theoretical costs, not complete consumed cost, historical valuation or expected movements. The same investigation documents missing cost/classification evidence. | Keep unavailable status visible. Obtain valued opening/closing inventory, complete relevant movements and reviewed classification before claiming actual COGS or variance. Weekly theoretical estimates remain separately qualified. |
| Sales and top-seller completeness | Existing metric provenance distinguishes observed, unresolved and absent dates, while expected source population remains unverified. Recent main already contains guarded historical recovery and coverage-note improvements. | Preserve these distinctions. A generic incomplete status is not itself proof of a failed connector. Any further repair must be scoped to actual source/period evidence, without weakening totals or zero/missing semantics. |
| Address and weekly hours | No venue settings endpoint or editor existed on the baseline. | Seed the owner-supplied details and seven-day schedule; owner-only read/write, explicit next-day closing, closed days, validation and revision-based stale-write rejection. Hours are display configuration, independent of reporting calendars. |

## Source evidence boundary

The retained ten-line `backend/src/test/resources/fixtures/ctb/invoice-semantics-evidence.csv`
contains wine, beer and food purchase descriptions but **no category or WET column**.
All ten therefore have unknown WET applicability from this CSV alone. Names and
supplier labels are not tax evidence. The category branches are contract tests,
not a measured claim of operational classification coverage. A real source category
sample or explicit reviewed applicability mapping is needed before certifying that
non-wine purchases are comprehensively classified. Recorded WET remains inspectable.

No live database, credentials, source session or deployed revision was inspected.
The unresolved data outcomes above need owner acceptance or current source evidence;
neither visual improvements nor passing tests establish operational completeness.

## Local verification

- Backend `./gradlew test spotlessCheck`: 2,186 tests, zero failures/errors,
  six skipped; integration tests use PostgreSQL/Testcontainers.
- Frontend typecheck, lint and production build passed. Full Vitest run:
  900 passed, one timeout in the unchanged authentication focus-refresh test.
  Its isolated rerun passed all 16 authentication tests. Before rebasing, the
  full 900-test suite also passed.
- Playwright: five audit/dashboard-editor flows passed, including keyboard
  information controls, overnight-hours saving, narrow-screen layout,
  recorded provenance and visible missing-WET status. Browser API fixtures
  were synthetic; these are not production/source acceptance checks.
- Documentation checks passed: 726 local link targets, 19 source hashes,
  217 requirement dispositions, 18 skills and 32 installed hashes.
- Fresh-context review findings were addressed. UI detector reported no
  findings on the new information, venue and purchase-tax controls.
