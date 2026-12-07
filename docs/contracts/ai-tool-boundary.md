# AI Tool Boundary Contract

The rules every Ask Goldy's (Conversational BI) tool must follow. The invariant behind them is in
`docs/system-context.md` ("Restricted, tool-mediated AI access"); this file states the contract
the code is held to.

## Rules

- Tools are registered by a stable enum identifier (`reporting/ToolId`). The model can only call
  tools in that enum.
- Every dimension, metric, grain, and filter a tool accepts is an enum or a bounded record
  (`MetricId`, `TimeGrain`, `Dimension`, `TimeRange`, …). No parameter accepts SQL, a free-text
  field name, or a free-text filter expression.
- `ToolDispatcher` authorizes before dispatch: `PermissionService.require(role, tool.resource(),
  READ)`, and additionally `require(role, metric.requiredPermission, READ)` for every metric a
  catalogue tool touches. A denial is returned to the model as an explicit "not permitted"
  result, never a filtered answer.
- Tools read through the `semantic` layer (resolved projections) only. `reporting` may depend on
  `semantic` and `auth` and nothing else; `ArchitectureBoundariesTest` enforces this.
- Tools return data plus widget specs conforming to widget schema **version 2**
  (`docs/contracts/widget-spec.schema.json`). They never emit executable UI code, JSX, or SQL.
- `BoundedToolCallingManager` caps a single answer at `MAX_TOOL_CALLS` (8) tool rounds.

## Current tool set

| `ToolId` | Purpose |
|---|---|
| `GET_SALES_BY_PERIOD` | Resolved daily sales over a range |
| `GET_SOURCE_PRODUCT_RANKINGS` | Separate LIGHTSPEED/CTB historical rankings; bounded dates/name/page, revenue or signed units; one whole-population net/gross basis, qualified coverage |
| `GET_MERCHANDISE_HISTORY` | Discover retained merchandise/product date bounds or rank Lightspeed merchandise over an explicit bounded range; source-qualified, not reconciled revenue |
| `GET_TOP_PRODUCTS` | Ranked products by resolved amount |
| `GET_RESERVATION_SUMMARY` | Bookings, covers, no-shows |
| `GET_LABOUR_VARIANCE` | Scheduled vs actual hours (cost is permission-gated) |
| `GET_INVENTORY_SUMMARY` | Purchases, wastage, stock |
| `GET_METRIC` | Any catalogue metric (`docs/metrics/catalog.md`) at a grain |
| `DESCRIBE_METRICS` | Approved definitions, units, versions, dimensions and grains; discovery excludes inaccessible operands, explicit selections are denied atomically |
| `RUN_METRIC_ANALYSIS` | Compose 1–6 explicit catalogue queries; authorize every operand and validate the complete plan before reading; preserve each bucket and scope. Optional `chart` selects LINE, AREA, BAR, PIE, DONUT, RADAR or RADIAL with bounded orientation/stacking and DATE/WEEKDAY/PERIOD alignment |
| `COMPARE_METRIC_PERIODS` | A catalogue metric across two periods; DAY ranges of up to seven days against the previous week render two date-labelled lines on a shared weekday axis (e.g. Monday–Friday). Other comparisons retain the date axis. |
| `RANK_DIMENSION` | A catalogue metric ranked by an allowed dimension |
| `GET_RECONCILIATION_STATUS` | Open conflicts and resolution state |
| `CREATE_DASHBOARD_DRAFT` | Proposes a query-only dashboard document for explicit user confirmation; authorizes every referenced metric, including metadata operands |
| `GET_RECIPE_COSTING` | Qualified recipe cost summary |
| `GET_SALES_BY_CATEGORY` | Sales by reviewed category, with coverage qualifications |
| `GET_RECIPE_INGREDIENTS` | One recipe's ingredient lines (qty/unit, cost, supplier, sub-recipe) |

Adding a tool means adding a `ToolId` value, a `ReportingTool` implementation with a bounded
`ToolInput` record, and a case in the conversational eval fixtures
(`backend/src/test/resources/conversational-eval/`).

Definition-only tools declare `referencedMetrics`; the dispatcher authorizes their transitive
operands as well as all `toMetricQueries` operands. Empty discovery can list accessible definitions;
explicit requests never silently omit denied metrics. A definition does not prove data availability.

The first governed-analysis slice composes existing metric queries, not relational plans. It accepts
no filters, formulas, field names or joins. Results preserve scope, nulls, statuses and provenance;
they do not sum daily ratios or balances. Top-seller lists use `GET_METRIC`. Broader ontology-assisted
planning is the accepted direction in [the decision](../decisions/0001-governed-conversational-planning.md),
but the relational registry remains disconnected until its semantic contracts are aligned.

## Clear requests and numeric presentation

The assistant supplies the current venue date from the configured venue clock on every turn.
Explicit dates remain authoritative. The prompt routes clear metric/period requests directly to
execution and reserves clarification for genuinely missing business choices. Category gross sales
must not be substituted with the reviewed ex-GST food/beverage metrics.

`RUN_METRIC_ANALYSIS` retains raw `value` and adds `displayValue`: percentage ratios are formatted
as percentages to two decimal places in the tool, and missing values remain null. The model need
not compute or round a percentage. `reservations.no_show_share_all_bookings` implements an explicit
all-bookings denominator separately from the operational expected-bookings no-show rate.
Prompt instructions guide model behaviour; they are not a deterministic guarantee of correctness.

Both the conversational model and Pi workspace model are offered the general metric tools instead of the redundant daily-sales,
top-products, reservation-summary, labour-variance and inventory-summary shortcuts. Those tools
remain registered for compatibility. This reduces ambiguous routes to the same requested figure;
permissions still run in `ToolDispatcher` for every call. Product metric queries with `PRODUCT`
now retain a separate series per normalized product name, with per-product missing-period notices.

Metric-analysis rows include the authoritative definition alongside the value. Attendance party
counts/proxies and source-qualified product amounts carry their meaning in result notes, so final
answers need not rely on recalling definitions from the initial prompt.

The assistant buffers generated text until completion. If the model makes no tool invocation and
only promises a lookup or asks permission to perform that read, it receives one recovery attempt; a second unexecuted promise becomes an
explicit failure. This English-language heuristic does not retry business/date clarification questions or any
attempt that reached a tool (including denied calls), and preserves the eight tool-round cap.
Text deltas therefore arrive after completion rather than progressively while the model works.

If every queried metric has explicit coverage with no observed dates and missing/unresolved dates,
no returned metric widget contains a numeric value, and no other data result lacks coverage metadata,
the application replaces model prose with a missing-data statement. It cannot publish the model's
claim that such evidence is a known zero. Observed zero, mixed observed/missing evidence, observed category/recipe results without metric provenance, definitions
without query evidence and denied tools remain distinct. This is a narrow invariant, not general
validation of all generated claims.

Category-sale results now state their inclusive date scope and source tax-basis qualification.
They are explicitly distinguished from reviewed ex-GST `sales.food`/`sales.bev` metrics, whose
missing coverage does not invalidate the separate observed category result.

Reaching the tool-round cap triggers one final synthesis using the accumulated evidence with all
tools disabled. The cap's internal “summarize” instruction is no longer returned as if it were the
answer. No extra queries are permitted; failure or another unexecuted promise yields an explicit
incomplete-analysis message. This does not authorize arithmetic or unsupported claims in prose.

Argument deserialization/record-construction failures return a sanitized `ok: false` tool result
for correction within the same round budget; invalid arguments still never reach the dispatcher.
Operational failures are not mislabeled as argument errors. Ranked product results label monetary
amounts and quantities with their own units so the model can distinguish their meanings.

### Pi workspace computation and public research

The separate Pi worker may expose offline Python over authorized private input bytes.
This is not a reporting query API: Python receives no SQL, database connection,
provider credential, application checkout or network. Governed metrics still come
from the fixed Spring reporting registry. Exploratory results cannot redefine those
metrics. Artifact registration remains a fenced Spring operation after isolated
format validation; saves to dashboards remain explicit query-only browser actions.

The public-research adapter accepts a bounded 1–128-character public search query
for any public topic, or a legacy fixed-topic enum. This is an external-research
exception to the enum-only reporting contract, not a business-data query interface.
Only that query is sent to the fixed search endpoint; the tool does not attach
conversation history, reporting results, files or the original user question.
The worker is instructed to exclude private figures, personal details, invoice
contents and credentials. Public research is blocked after any private tool is invoked, including across
resumed snapshots; mixed investigations must research first. This prevents later
searches from carrying internal tool results. Query selection is model-mediated:
user-supplied private text in user messages is still protected by instructions,
not a deterministic content classifier. Public research questions must omit private details.
Returned summaries are untrusted public evidence, distinct from governed figures.
Citations retain original public HTTPS URLs and retrieval times; local/IP addresses,
credentials, nonstandard ports and executable schemes are rejected. No returned
URL is fetched by the worker. Search reservations share the investigation budget.
Research remains controlled by the existing worker feature flag; this change does
not enable or deploy it in any environment.

Pi receives the current Melbourne date and explicit discovery/execution guidance.
Reporting HTTP 400 returns sanitized argument-correction feedback; permission
errors stay explicit and operational failures are not reclassified as bad input.
These instructions improve routing but do not prove model tool-selection accuracy.

### Inline analytical charts

Every answer considers whether a visual helps. `run_metric_analysis` without `chart`
retains its table contract; with `chart`, it returns a schema-v2 `chart` widget computed
entirely from the same authorized metric results. No model-supplied values, scripts,
field names, transformations or joins are accepted. All result notices and provenance
remain attached and evidence-bound in the workspace.

Charts have at most six series and 366 categories. They use one unit/grain; separate
charts are required for different units. TOTAL buckets remain totals, not daily points.
DATE keeps dates, WEEKDAY overlays matching <=7-day DAY ranges, and PERIOD overlays
equal-length DAY ranges by day number. All series have distinct keys and aligned
categories; absent values remain null. A single value or wholly absent data is not a chart.

PIE/DONUT requires one additive query, complete nonnegative observations and coverage,
and 2..12 categories. Top-N rankings never imply a whole. RADAR requires 3..12 complete
nonnegative comparable categories; RADIAL uses 2..12 categories on an explicitly
labelled maximum-observed-value scale, not an invented target. Stacked AREA/BAR requires
one additive grouped query and complete nonnegative values. Ratios and stock balances cannot become stacked or part-to-whole charts. Mixed units,
duplicate labels and oversized charts are rejected rather than silently transformed/truncated. The assistant can use a valid alternative or explain the limit.

## Historical merchandise access

`GET_MERCHANDISE_HISTORY` reads the existing `resolved_sale_line` view through a semantic
port. COVERAGE discovers current date bounds and observed-day counts for merchandise and
reconciled product/day data independently; it never assumes continuous coverage. PRODUCTS
ranks at most 100 source product groups over an inclusive range of at most 3661 days.
Both modes require `sale-items.metrics` and `reconciliation.sales` READ permissions before
any read. Groups retain site, product number, SKU, source name and category; no identity join
or addition to reconciled product metrics is implied. Unknown quantities/amounts stay null.
Results carry the historical audit's missing-line and payment-join inflation limitations.
This exposes existing observations; it neither repairs history nor certifies completeness.

Named-product questions use `GET_MERCHANDISE_HISTORY` SEARCH with a bounded literal
`productName` (1–100 characters). Matching is case-insensitive substring search, before
aggregation and paging; `%`, `_` and SQL-looking text are literal values, never expressions.
Both SEARCH and PRODUCTS support zero-based `page` (0–10000), return the full matching-group
count and `hasMore`, and retain first/last matching dates, observed days and line counts.
A ranking omission never establishes product absence. Results preserve variant/modifier
names and categories separately. Observed quantities remain reportable with qualifications;
unknown full-period totals do not erase known partial observations. No matches mean no
matching retained evidence, not zero sales; matching days do not certify source completeness.

### Source-qualified historical rankings

`GET_SOURCE_PRODUCT_RANKINGS`, `/api/dashboard/product-rankings` and the dashboard historical
product explorer share `SourceProductRankingQuery`. Source is mandatory; overlapping sources
are never added. Inclusive ranges are limited to 3,661 days, literal name filters to 100
characters and pages to 100 groups. Revenue uses net only when every selected observation
supports tax (including sign/magnitude checks), otherwise the entire ranking uses gross.
CTB net evidence comes from `resolved_product_ranking_basis` (V127): every constituent source fact must independently pass known site/amount/tax/units, sign and tax-magnitude checks before alias aggregation, and aggregate gross/units must match the selected resolved row. Invalid components cannot cancel into a supported aggregate. Existing classification/cost views are unchanged.
Signed units are a separate order; returns/modifiers remain included as observed. Unknown
operands remain unavailable. Ties use the source identity tuple in deterministic database order.
Lightspeed groups site/product number/SKU/name/category; CTB retains its selected product/day
name-alias grain, so native products sharing an alias remain indistinguishable. No permanent
cross-source identity or cutover is inferred. Calendar presence is unverified population coverage,
not completeness; partial observations can change rank. Classification/cost permissions are
not extended and rankings do not supply food/department/actual-cost measures.

Both REST and Ask require `sale-items.metrics` plus `reconciliation.sales` read permission.
The explicit full-ranking export request reads all matching groups in one repeatable-read
snapshot, includes its generation time/qualifications, and fails above 20,000 groups rather than
truncating. The CSV records that fresh snapshot, including all pages and formula-safe source
text. It may differ from an earlier on-screen page if ingestion has advanced.


Catalogue metric plans share the [execution limits](../metrics/catalog.md#execution-and-summary-limits):
3,661 inclusive days per read, at most six prepared reads per tool plan (including
comparison summaries), and bounded calendar/output reservations. Product input is
SQL-limited and overflow rejects the answer without partial totals. Saved dashboards
and catalogue exports retain the same policy. Closing-stock stat/table summaries are
unsupported until a period aggregation policy is approved; daily charts remain available.


Pi and the legacy assistant share the offered-tool selection on `ToolId`; superseded
summary tools remain callable for compatibility but are not advertised. Multi-metric
summary notices name the metric and period so absent wastage cannot qualify observed
purchases. Pi argument-error feedback identifies chart unit/grain constraints and
suggests a table inspection for rejected charts; operational errors remain distinct.

Recipe costing defaults to 50 rows (including legacy limit 0), accepts at most 500,
and reports returned/available counts and truncation. Recipe IDs support ingredient
lookups. Cost source, price source, coverage, capture time and stale state survive
into the result. Unknown margin/GP stays unavailable; recorded zero costs do not
establish either free product or an uncosted recipe. The bound limits model output,
not the existing semantic recipe read, which still reads its current recipe set.

Public search preserves valid provider publication timestamps separately from the
retrieval time and uses snippets when a summary is blank. Neither timestamp proves
an event date; time-sensitive queries must specify dates/location and final answers
must establish relevance from returned evidence.
