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
  this environment. No authenticated browser session was available. **None of
  the 22 live model questions has run.** No production settings or data were changed.

The research request shape was checked against the [official search API](https://api-docs.deepseek.com/api/search/).
Provider/network behavior is covered locally with synthetic responses, not a live
search call. User-message confidentiality still relies on the model following the
public-query instructions; internal tool evidence deterministically closes research
for that investigation.
