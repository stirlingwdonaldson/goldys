# Goldy's application state

Implementation baseline: `24ed4a70`, 4 November 2026. Repository capability only; live
configuration, source availability and production acceptance were not verified.
Pi update, 16 November 2026: the core workspace is deployed at `96c9af4d`; normal
login/reporting are user-confirmed. Other operational acceptance is limited to the
[evidence record](operations/pi-production-followup-2026-11-16.md). This does not
re-certify the older source/data capability baseline below.

Local update, 2 December 2026: [next-phase implementation](plans/incomplete-data-2026-12-02/implementation-handoff.md)
adds guarded Tanda capture/publication with explicit whole-window holds, an explicit-mode
Lightspeed operator and reporting acceptance preparation. These changes are not published
or deployed; source completeness and authenticated owner acceptance remain unestablished.

Local candidate, 3 December 2026: the [dependability programme](plans/dependability-2026-12-03/README.md) adds retained owner-only weekly report issuance and linked corrections, atomic CTB capture safeguards, durable projection retries and fail-closed dependent reads, safe retained failure history and optional projection monitoring. These are isolated candidate changes; the programme evidence distinguishes local verification from publication, deployment and operational acceptance.

| Area | Exists in the repository | Remaining boundary |
|---|---|---|
| Data foundation | Immutable byte-faithful raw ledger, bitemporal canonical entities, reconciliation and resolved semantic projections; table-driven permissions. | Operational completeness and semantic correctness need dated evidence; infrastructure alone does not certify measures. |
| Weekly report | Live report, targets, matching Excel snapshot, food/beverage/waste/count details and qualified CTB source-cost estimates; local candidate retains exact issued snapshots/workbooks and reasoned linked corrections under current permissions. | Representative current-week validation; actual COGS rows (whole-venue weekly COGS is in the API and owner view) and stock variance; broader custom reports; operational issuance acceptance and automated delivery. |
| Sales detail | Merchandise versus POS payments at cent precision; missing amounts, different observed date populations and conflicts stay visible. Payment report key collisions fail before publication. | Historical multiplied/missing merchandise needs clean source exports and reviewed corrections; POS tender comparison does not establish bank settlement. See [comparison safeguards](operations/sales-payment-comparison.md). |
| Venue hours | Owner-confirmed [regular hours and payment grace](srs.md#venue-hours-and-sales-attribution) in Ask context and `VenueClock`: closing plus 30 elapsed minutes, inclusive, with overnight/DST tests. | The instant-based attribution helper has no production ingestion/reporting caller yet. Existing reports retain supplied dates; date-only and unqualified source-local timestamps cannot safely be shifted. Holiday exceptions and historical effective dates are unconfirmed. |
| Financial meaning | Invoice purchases and qualified source/theoretical costs remain distinguishable. | Actual valuation and complete expense evidence gate actual COGS/operating profit; physical cash and bank/processor evidence need discovery. |
| Prime cost | Target scope, not established by existing source-cost estimates. | Actual COGS and labour cost must both be validated on comparable bases; weekly inclusion waits on labour readiness. |
| Sources | Lightspeed scheduled webhooks; CTB AJAX/SFTP; OpenTable assisted-session JSON with CSV fallback; Tanda validated roster/timesheet capture, daily team reporting and owner-only named shifts with breaks and approval status (see [setup](connectors/tanda.md)); Deputy webhook retired. | Tanda weekly payroll reconciliation, additional workforce detail and heuristics, source fitness and any new cash/bank/expense integration; menu canonicalization remains a documented gap. MarketMan history remains a possible one-time input. |
| Reservations/reviews | Canonical reservations and reviews; review detail UI and classification code. | Validate metrics, source coverage and summary quality. Reservation covers are a party-size proxy, not verified actual arrivals. |
| Products/stock | Product classification and reviewed mappings; stock-count/waste/recipe evidence and qualified reporting paths; Wastage (by item, reason, food/drinks, record, line) and Stocktakes (list, area totals, count-to-count changes matched on CTB stock identity) preview screens. | Complete supported units/movements/valuation, unexplained variance and replenishment recommendations. |
| Forecasting | [Daily persisted TimesFM net-sales runs](decisions/2026-12-24-daily-forecast-and-trial-model.md) with holiday adjustment and comparison to actuals, and a trial sales model scored beside them. On-request [top-item stock cover](decisions/2026-12-12-top-item-stock-cover-forecast.md): usage forecasts for the top 15 stock items, driven by the net-sales forecast (sizes combined through CTB recipes), limited to 14 days ahead, against the latest complete stocktake, invoices and header-only CTB stock orders, with shortfall days flagged. | Validate revenue and individual-product contracts against actual API capability and source fitness before calling them accepted. Item forecasts are not persisted or compared with actuals; stock-order quantities are unavailable; sub-recipes are not expanded. |
| Interaction | Pi-backed Ask Goldy's with existing Spring accounts/permissions, persisted investigations, queued follow-ups, Stop/retry, bounded reporting/public research and explicit query-only dashboard saves. Legacy frontend rollback retained. | Remaining production workflow acceptance; real provider invoice reconciliation; files/sandbox disabled; reusable custom report lifecycle and manager mapping remain separate dependencies. |
| Users/follow-up | Owner account administration; domain review/curation queues and local data corrections. | Manager grants; general assigned operational follow-up lifecycle. Existing review queues do not establish a complete task workflow. |
| Automation | Source ingestion schedules. | Business report delivery and condition-based notification/export automation are target gaps, distinct from ingestion scheduling. |

## Read with care

Use the [issue index](roadmap.md) for proposed work and the [PRD](prd.md) for target
scope. An issue closed as implemented still needs the appropriate acceptance
evidence before being described as operationally verified.

## Pi workspace migration (local implementation)

The released Pi 1.5.2 session adapter and disabled persisted-job/private reporting interfaces are under implementation. Existing Ask remains the user path. See [implementation evidence](design/pi-workspace-implementation-2026-11-15.md) for observed tests, incomplete slices and acceptance gates. Do not enable `app.workspace.enabled` for a pilot yet.

The local branch includes response-bound reporting evidence, a digest-pinned worker
image and conservative policy stamps for legacy conversation history. Pre-V120 legacy
threads remain stored but are restricted because their historical access cannot be
verified; new legacy conversations remain available. The history screen withholds
cached content until reauthorization and hides it on failed reads. These safeguards
do not complete the sandbox, files, research, accounting or operational transition.
