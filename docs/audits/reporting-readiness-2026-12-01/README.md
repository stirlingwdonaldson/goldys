# Reporting readiness — 1 December 2026

Owner-requested investigation of COGS, labour, top sellers, net sales coverage, food
cost %, inventory observations, supplier spend and the weekly report. Required
scope is history from each source's first use through the present, not just a
recent period. This is dated evidence, not a completeness certificate or approval
to operate production.

## Evidence

Production PostgreSQL sessions forced `default_transaction_read_only=on` and bounded
statement timeouts. The [aggregate snapshot](aggregate-snapshot.json) was captured
at 19:40 Melbourne in a read-only repeatable-read transaction using
[`audit.py`](../../../ops/audits/historical-coverage/audit.py). Additional bounded
queries inspected the latest raw Tanda timesheets and CTB stocktake pages, current
invoice relationships, cost/classification inputs and 23–29 November reporting.
Those follow-up queries ran in separate read-only snapshots while ingestion continued.
No credentials, environment files or individual employee/customer records were exported.

Code inspection used main `bacec0a7`. No authenticated browser session or live source
API enumeration was performed. Container checkout labels differ between frontend
and backend; this is not a deployed-binary equivalence assertion. Source receipt
dates and business dates are different. Missing dates are not assumed closed or zero.
Canonical sale-line versus resolved-line comparison found zero missing, orphaned
or differing identities/quantities/amounts/dates across 1,537,577 current lines.

## Current state

| Area | Observed state | Required work |
|---|---|---|
| Headline sales | 1,993 dates, 23 November 2020–30 November 2026; no null net values or unresolved conflicts. Five missing 2026 dates before today: 27 January, 1 April, 15–17 June. | Verify closures versus absent imports. Dashboard defaults include today before its daily feed arrives, unnecessarily qualifying the entire recent window. Explicit ranges must retain real gaps. |
| Top sellers | 21,102 resolved product/day rows across every date 8 July–30 November; no null amounts. Only CTB feeds this projection. | Use completed-day defaults. Historical Lightspeed merchandise is a different semantic path and is not included by this dashboard ranking. Establish a compatible historical ranking basis without double-counting CTB/POS overlap. |
| Theoretical COGS | 20,889 current CTB detail facts across 145 dates; 18 July is absent. 7,943 facts have zero unit cost with nonzero quantity. No observed date is fully classified with known net basis; only 15 dates meet the 95% sales-classification gate. | Complete reviewed mappings and supported source costs. Do not substitute current recipes for historical costs, or purchases for consumed cost. Food/beverage allocation does not establish BOH/FOH allocation. |
| Actual COGS / food cost % | Inventory summary intentionally returns no food-cost percentage. Weekly theoretical rates are separate. | Establish opening/closing valuation, purchases, movements, units/tax and allocation on matching periods; implement actual-cost reporting. Arbitrary-day history cannot be inferred from intermittent stocktakes. |
| Labour | 529 current Tanda roster/worked facts; worked history 9 November–1 December, rosters through 15 December. All 205 unique shifts in the latest raw capture are canonical; 39 lack time endpoints. | Dashboard remains a fixed awaiting-reporting tile. Expose the existing authorised summary and unavailable states. Unknown inputs propagate through team/day and whole-day totals; do not relabel these as complete payroll. Native teams have no approved FOH/BOH grouping. |
| Inventory observations | 15,131 count lines across 35 stocktakes (25 May–1 December); 1,021 wastage lines (10 September–30 November). Notice unconditionally says incomplete. | Distinguish unknown external coverage from an identified missing population. Correct stocktake snapshot membership before trusting aggregate valuation; see below. |
| Supplier purchases | 1,610 current headers, 8,063 lines. 1,221 headers lack supplier identity and 6,367 lines lack invoice identity. One 1989-dated invoice makes the minimum date misleading; 2026 invoices start 2 April. | Replace unconditional incomplete notice with source qualification, retaining specific missing-line/identity warnings. Recover historical relationships from evidence, never invoice number alone. |
| Source freshness | CTB and Lightspeed delivered on 1 December Melbourne; Tanda hourly capture succeeded. OpenTable last captured 12 November. Detailed recipe definition/section capture last occurred 26 October, despite recipe-list refresh continuing. | Catch up OpenTable and verify detailed recipe refresh. Successful receipt does not prove all-history capture. |

## Completed-week check: 23–29 November

* Seven resolved sales dates: net $160,226.9717, GST $15,931.1182, gross
  $176,158.0899. Recorded payments cover seven dates and total $173,282.40;
  payments and sales have different bases and this difference is not a cash variance.
* All 50 recorded invoices have supplier identities and lines. Their 221 lines
  total $34,845.48 ex tax. This supports known supplier spend, not a certificate
  that every external invoice arrived or that all discounts/tax bases reconcile.
* 1,040 product/day observations have known tax basis. 222 are unclassified,
  representing $14,334.6304 net. Daily classified-value coverage is 87.01%, 92.64%,
  91.02%, 89.41%, 85.63%, 93.69%, 93.22%: all below the unchanged 95% gate.
  Examples requiring review include sharesies classic, caprese schnitty, pint iggy
  ginger beer and gnocchi chorizo; names alone do not authorize mappings.
* 519 source facts have zero unit cost with nonzero quantities. Supported known
  theoretical costs: food $17,478.07 (166/233 observations), beverage $5,264.23
  (303/570). These are partial source-cost estimates. Other/unknown costs are not
  silently allocated to food/beverage.
* 162 worked shifts include 21 with unknown hours/cost and one source zero cost.
  Every date has at least one unknown team cost, so current aggregate rules
  withhold complete daily labour totals. Some known team/day wages still exist.
  Oncosts are excluded; payroll reconciliation remains outstanding.
* 102 wastage lines cover seven dates, source value $865.8877. 62 are beverage;
  40 remain unclassified. Counts and waste are observations, not continuous balances.
* 165 effective target records exist, dated 7 July 2025–20 July 2026; carry-forward
  targets are available but require owner review for present relevance.

## Confirmed stocktake membership defect

For stocktake 45 (24 November), the latest successful CTB run advertises and
delivers 422 distinct lines. Their raw `subTotal` sum is $49,996.995103…; the
header is $49,996.9961. All 422 IDs exist canonically and their values agree within
one cent. Current canonical/reporting data additionally retain **27 older lines
worth exactly $507** absent from this capture: 449 lines total $50,503.9953.

Identity is source `id`, not `stocktakeDetailId`. Matching only the current header
version also gives a false missing-line result: unchanged facts legitimately
retain older header-version provenance. Compare by source and stocktake ID.

The existing [identity contract](../../connectors/matching-and-identity.md#stock-count-canonical_stock_count)
explicitly does not retire rows merely because a later response omits them.
This is a snapshot-membership design gap, not evidence that 422 lines failed parsing.
A correction must establish complete-snapshot semantics, retain the exact raw-page
manifest, lock the parent, reject stale/partial/conflicting captures and preserve
bitemporal history. Retry, empty snapshot, reappearance and legacy replay behavior
need PostgreSQL tests. Do not delete the 27 rows or enable a blanket replay.

Stocktake 41 also differs: latest raw detail totals $1,405.24 versus header
$1,279.74. This discrepancy is already in the source and is not solved by retiring
absent lines. The 1 December stocktake contains 420 zero-value lines; zero values
do not establish that a physical stocktake has been completed.

## Weekly report readiness

Ready as qualified observations: headline sales/GST/gross, recorded payments,
invoice purchases, effective targets, reviewed sales subtotals, recorded waste and
known theoretical costs. Food/beverage comparisons are withheld below 95%
classification coverage. Complete theoretical cost rates require complete supported
costs and classification. Stock observations need the membership correction above.
Recent reviews need OpenTable capture after 12 November.

Actual COGS, stock variance, physical counted cash/banking variance and COGS YTD
remain unavailable pending validated evidence and implementation. Labour is not
included in this report; integration waits on its reporting/payroll basis. Report
and Excel must retain matching availability and qualification decisions.

## Historical recovery and source work

1. **Lightspeed 2025:** production still has 41,743 sale lines totaling $185,640.24
   gross. The retained large export hash documented in the
   [26 November audit](../../../ops/audits/historical-coverage/README.md) still exists
   in two raw copies. That audit identified 369,513 missing IDs; this investigation
   corroborated the unchanged annual total, not a fresh full ID-by-ID recount.
   Use the guarded historical-recovery workflow with reviewed independent source
   controls; raw payment-joined exports are not safe for blind replay.
2. **CTB 18 July:** detailed facts are still absent, although product/day totals
   exist and raw recovery candidates were retained. Other 8–24 July detail dates
   have since recovered. Verify the two-page population and perform bounded detail
   recovery without adding revenue again.
3. **Invoices:** outstanding flags include 1,015 PDF-only-line flags, 106 extraction
   failures, 22 amount-basis flags, six missing PDFs, three unparseable PDFs and one
   ambiguous PDF. Counts are flags, not distinct missing invoices. Recent hourly
   imports remain partial for a withheld placeholder/ambiguous invoice identity;
   valid invoices continue. Review individually and retain raw provenance.
4. **Tanda:** default capture is 30 days, configurable to at most 366; not an
   all-history backfill. Establish first-use date and reconcile independent completed
   payroll exports, missing time endpoints, source zeros and oncosts.
5. **MarketMan:** no retained raw population. Pre-CTB history requires source access,
   extraction and a verified cutover; replay cannot generate it.
6. **OpenTable:** catch up the assisted-session source since 12 November. Future
   reservation dates do not prove freshness or full historical coverage.

## Delivery boundary

This audit made no production writes, source pulls, deploys or configuration changes.
The follow-up code changes are recorded separately below; neither commits nor tests
establish deployed behavior. Production replay/deployment requires separate approval.

## Local fixes following the audit

The dashboard's default sales/product/purchase range now ends yesterday in the
venue timezone. Explicit ranges, including today, retain their missing-date
qualifications. This removes an avoidable default-window gap; it does not certify
historical completeness.

The dashboard now queries the existing authorised labour summary for the displayed
reporting range and shows **Recorded wages** instead of the fixed awaiting-Tanda
placeholder. Wage failures and permission denials remain local to that card.
Missing totals remain missing, source notices respect the incomplete-data display
preference, and the card links to team-level evidence. This is not a new labour
percentage, payroll total, oncost calculation or FOH/BOH allocation.

Inventory and supplier-purchase notices now distinguish unverified external
coverage from known missing evidence. Missing invoice lines, supplier relationships
and line amounts still produce incomplete notices. Demo responses use the same
qualification language. No completeness gate or cost calculation was relaxed.

The stocktake membership issue, historical recovery, invoice identity extraction,
source-cost/classification gaps, payroll basis and missing source history remain
open for the reasons above. No production repairs or source pulls were performed.

### Local verification

- Backend full test and Spotless run passed: 2,189 tests reported, six skipped,
  zero failures/errors. Final warning/test refinements then passed the four focused
  reporting test classes and Spotless.
- Frontend typecheck, lint and production build passed. All 905 tests across 152
  files passed with two workers. An earlier higher-concurrency run had two
  timing-sensitive failures in authentication-focus and Excel export tests; neither
  recurred in the full rerun.
- Documentation checks passed (731 local link targets, source hashes, requirement
  dispositions and skill checks); whitespace and UI detector checks passed.
- Independent read-only review approved after optional-notice handling and the
  incomplete-data preference were covered by regression tests.
- Ripwire identified similar test setup and dashboard-function growth. These
  advisory findings were reviewed and retained to keep the change focused. Its
  impacted-test scan is not proof that tests ran; execution evidence is above.
- Browser regression passed against the local production build with fixture
  responses: wages use the displayed range, desktop/mobile views render without
  horizontal overflow, and wage denial preserves sales while hiding stale wages.
  Both screenshots were visually inspected. This did not exercise production auth
  or prove live source completeness.
