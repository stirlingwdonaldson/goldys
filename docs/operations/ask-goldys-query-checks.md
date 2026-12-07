# Ask Goldy’s query breadth checks

The [22-question set](../../agent-worker/test/query-breadth.json) covers internal
figures, definitions, comparisons, charts, source history, public research and
mixed questions. Routes are expected tool families, not a prescribed exact call
sequence: discovery and chart requests may legitimately use additional tools.

## Acceptance for a live Pi run

Run each question in a fresh test investigation, with a fixed venue date and
synthetic data. Record the tool names, arguments, response, completion state and
whether the answer is grounded. Also repeat sales, labour cost and stock questions
with denied access, missing data, observed zero and partial coverage. Check that:

- Internal numeric claims come from authorized reporting calls in that turn.
- Periods, units, source separation, nulls, notices and provenance survive synthesis.
- Denial is not retried as a different route; no-result is not zero.
- Public searches contain only public terms, citations are returned URLs, and
  external events are not presented as a proven cause of internal changes.
- Invalid arguments can be corrected; service errors are not presented as data.
- Explicit dates win over relative-date defaults, and charts do not create dashboards.

## Local verification and limits

Worker regression tests exercise the HTTP bridge, authorization failures, argument
feedback, public-query validation, reservation accounting, cancellation and citation
validation. Frontend tests cover mismatch visibility, searching, empty/denied states
and public citations. These are deterministic tests with synthetic responses; they
do not measure model selection or answer accuracy. The existing Spring live LLM
evaluator targets the legacy assistant, not the Pi worker. A live Pi run requires
an authenticated test environment; no production session or credentials are used
by these local tests.


### Observed verification, 7 December 2026

- Frontend: 169 test files / 986 tests passed; typecheck, lint and build passed.
- Pi worker: 35 tests passed; typecheck and build passed.
- Browser: mismatch searching, keyboard focus and page overflow passed at
  1440px and 390px. The visual review prompted a timestamp-formatting correction.
- Independent source review approved the revised research/private-evidence boundary.
- Documentation static checks passed.
- Production testing was authorized, but `GET /api/me` returned HTTP 401 from
  this environment. No authenticated browser session was available. At that point none of the 22 live model questions had run. No production
  settings or data were changed. The subsequent browser-run result is recorded below.

The research request shape was checked against the [official search API](https://api-docs.deepseek.com/api/search/).
Provider/network behavior is covered locally with synthetic responses, not a live
search call. User-message confidentiality still relies on the model following the
public-query instructions; internal tool evidence deterministically closes research
for that investigation.


### First production browser attempt

The supplied `goldys-question-results.json`, captured at
2026-12-07T08:59:18.282Z, confirms one accepted submission:

- Question: “What were gross sales from 1 to 7 November 2026?”
- Started: 2026-12-07T08:59:11.856Z (19:59:11 Melbourne).
- Job: `7a5beeb8-0c18-445f-99cb-92487789f4de`, revision 3.
- Terminal state: `INTERRUPTED`; the runner reported no HTTP error or user stop.
- Returned history: the user question only, with no assistant answer or reporting evidence.
- Completed questions: 0. Submitted questions: 1. Remaining questions: 21,
  not submitted because the runner halts on a non-completed job.

This proves authenticated submission, not tool selection, figure correctness or
successful model execution. Raw tool calls are not included in this export.
`main.ts` maps non-budget exceptions to `INTERRUPTED`; `WorkspaceHistory` omits
assistant messages without text. The export therefore cannot identify the failure
cause. A read-only attempt to reach the documented worker host for its fixed
interruption logs failed with “No route to host”; no logs were retrieved and no
service was modified. The next diagnostic evidence needed is the worker/provider
failure information for this job and time, before repeating the complete suite.


### Confirmed cause of the first interruption

Read-only host inventory located `goldys-pi-production.service` and
`goldys-pi-worker-production` on the current VM. The old runbook's separate worker
host is no longer a reliable location for this deployment.

A PostgreSQL session forced to `default_transaction_read_only=on` inspected only
the failed thread's assistant termination metadata. It recorded:

- Provider/model: `goldys-deepseek` / `deepseek-flash`.
- Assistant stop reason: `error`.
- Provider HTTP status: `402`.
- Provider error type/code: `insufficient_balance_error`.
- Provider message: `Insufficient Balance`.

The local service journal also recorded the worker's fixed interruption message.
This establishes the cause of this attempt: provider billing rejected the model
request. It does not establish the current balance or the success of any later
request. No credentials, environment files or full private snapshots were retrieved;
no production records, configuration or services were modified. No additional live
questions were submitted. Restore provider funding or configure an explicitly
approved funded provider before repeating the suite; these results cannot measure
model tool selection or answer accuracy.

### Funded production baseline: 22 completed investigations

The user-supplied `goldys-question-results (2).json`, captured at
2026-12-07T09:10:54.876Z, records all 22 investigations in `COMPLETED` state,
with no runner errors or user stop. The first submission began at
09:07:26.776Z. This confirms model execution after the reported funding top-up;
completion is not an answer-quality pass. This is the deployed baseline, not a
live evaluation of the local changes. Private answers remain in the supplied
attachment rather than being copied into this repository.

| Cases | Observed result |
| --- | --- |
| Sales, comparison, trend, bookings, covers | Returned numeric evidence and answers consistent with the inspected values; covers explicitly identified as an attendance proxy. Trend prose overgeneralises weak weekdays despite the visible Tuesday spike. |
| Definition | Discovered the no-show definition and distinguished its denominator from related metrics. |
| Labour, labour cost | Reported unavailable data rather than zero, with period coverage qualifications. |
| Ratio | Returned value matches evidence, but omitted UNKNOWN freshness and the attendance-proxy qualification; no missing periods is not proof of completeness. |
| Purchases | Incorrectly described conflicting coverage. The summary contains two metrics: purchases has seven observed dates; wastage has seven unresolved dates. The unscoped summary notice is ambiguous, but per-metric provenance is consistent with the separate purchases query. |
| Wastage, stock | Correctly withheld unavailable totals. Stock additionally transferred unresolved coverage to a purchases subtotal, repeating the summary-scope confusion. |
| Reconciliation | Distinguished open conflicts from unresolved days. Domain-wide unresolved counts do not establish which dates are affected. |
| Recipe | Returned qualified recipe rows and acknowledged truncation; unavailable profitability was not calculated. Some assertions about zero values being uncosted and suspected mapping faults remain hypotheses rather than demonstrated causes. |
| Categories | Returned source category rows; arithmetic sum matches the approximate answer. Domain-wide reconciliation counts were used to qualify a specific week without date evidence. |
| History, named product | Used retained merchandise observations and kept variants/modifiers separate, with completeness caveats. |
| Source ranking | Returned a bounded ranking with pagination and source qualifications, but inferred shorter availability from observed dates without evidence of availability. |
| Public events, suppliers, competitors | All three refused because production exposes only the four legacy public topics. No requested research or citations were delivered. |
| Mixed | Retrieved internal figures and public weather/holiday sources, but could not research events. Correctly distinguished forecasts from historical weather. Unsupported inferences included calling a holiday-free week ordinary trading and suggesting the daily pattern excluded a week-wide external driver. |

Four cases (sales, covers, stock, mixed) contain an intermediate “Reporting result
unavailable or incomplete” history entry before completion. That text can represent
a tool error, invalid result schema or deserialization failure; the export does not
identify which. Do not count these as four proven argument-selection failures.

The purchases finding supports the existing preference for precise metric calls
over overlapping summary shortcuts. Local reporting instructions now additionally
require per-metric/per-period coverage attribution, preserve ratio qualifications,
and prohibit unsupported explanations based on observed dates, holidays or sales
patterns. These prompt changes need another model evaluation; static checks cannot
prove that the model follows them. The existing general public-query implementation
addresses the deployed four-topic restriction but has not been evaluated live here.

Not established: independent source-ledger correctness, every raw tool call and
argument, denied-role behaviour, live local-branch public search, or model compliance
with the revised synthesis instructions. No deployment or production setting change
was performed for this review.

### Stored-call and figure audit for the PR

Read-only access to the 22 test snapshots established 44 calls: 38 successful
reporting calls, two successful public searches, and four reporting HTTP 400s.
The four failures were `run_metric_analysis` chart requests: sales and covers each
combined TOTAL and DAY queries; mixed context combined AUD and covers; closing
stock requested a chart with no values. Existing chart validators intentionally
reject those shapes. These are recovered failures, not 44 successful calls.

All 38 browser reporting payloads exactly matched their stored tool-result payloads.
Read-only repeatable-read queries independently compared returned values with the
current resolved observations using decimal arithmetic:

| Evidence checked | Matching rows/points |
| --- | ---: |
| Metric-analysis rows (including missing values and derived ratios) | 82 |
| Daily chart points | 72 |
| Named-product quantities, amounts and coverage | 7 |
| Source-ranked product quantities, net revenue and coverage | 25 |
| Source-category totals | 14 |
| Retained-history bounds/counts, including repeated calls | 6 |
| Recipe costs, actual costs and menu prices, including the repeated first 50 | 550 |

No numerical mismatches were found in those comparisons. Recipe validation uses
resolved definition costs with the adapter's newer-evidence preference, and the
legacy price/actual-cost fields; comparing the legacy recipe table alone would be
incorrect because the current semantic read overlays newer definitions. The
product ranking's 410-group count also matched. Source originals, financial
completeness and previously qualified upstream data were not certified by this
check. Numeric agreement does not validate the model's interpretation of a value.

Manual answer review checked the displayed tables, rounded figures, comparisons
and definitions against the returned evidence. The named-product answer omitted
one returned matching eggplant-special variant, despite seven returned groups and
no remaining page. Public holiday prose removed a tracking query from a returned
citation URL; the weather citation was returned verbatim. Both provider search
calls completed with public sources, but they exercised legacy topics, not the
new unrestricted query path. The provider's documented request/response contract
was checked against https://api-docs.deepseek.com/api/search/ .

Corrections in this PR:

- Both assistant harnesses now use the same offered-tool selection, excluding five
  superseded summaries without removing compatibility dispatch or permissions.
- Multi-metric notices name their metric and period. Recipe results preserve
  source/coverage/freshness and recipe IDs, state truncation and bound output to
  500 rows, defaulting to 50 rather than allowing an unbounded limit of zero.
- Chart descriptions and sanitized correction feedback explain unit/grain
  constraints and recommend inspecting tables when chart data is unavailable.
  Browser history distinguishes invalid arguments from missing reporting evidence.
- Synthesis guidance preserves ratio qualifications, all matching dish variants,
  metric-specific coverage and the distinction between observations and causes.
- General public queries cover suppliers, competitors and events. Search summaries
  retain valid publication dates separately from retrieval times and fall back to
  snippets when summaries are blank. Public queries remain blocked after private
  tool access; no internal evidence or conversation is attached to a search.

Regression coverage includes summary notice attribution, Pi catalogue selection,
recipe limits/truncation/qualifications, sanitized argument status, chart shape
rejection, search topics/citations/timestamps, permissions and the research fence.
The broadened search and revised prompts have not been deployed or exercised with
the live model. Production billing is no longer a blocker, but this host has no
user-authenticated browser automation session. The existing browser runner can
repeat the same evaluation after deployment; no credential extraction, synthetic
production session or production database write was used for this audit.

Tracked implementation defects: [issue #322](https://github.com/stirlingwdonaldson/goldys/issues/322).

### Final local verification for publication

- Full backend `test spotlessCheck`: 2,720 tests completed, eight skipped. The two
  failures were expected-text mismatches after scoping notices and changing the
  tool description. No production-code change was needed; the comparison assertion
  and shared frontend contract fixture were updated. The affected rerun passed
  all 66 tests (15 reporting/contract cases plus 51 architecture checks), and
  Spotless passed. This is a full run plus corrected focused rerun, not a second
  complete-suite run.
- Worker: 36 tests, typecheck and build passed. Browser runner: four tests passed.
- Frontend: 169 files / 986 tests, typecheck, lint and production build passed.
- Documentation/static comment-policy checks passed. Fresh-context independent
  review approved the changes, including recipe and public-search follow-ups.
- The opt-in legacy live-model evaluator was not run; it does not evaluate Pi.
  The changed evaluation-question JSON was parsed successfully.
