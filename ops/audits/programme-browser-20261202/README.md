# Programme demo browser acceptance — 2 December 2026

Passed a bounded Chromium check of the built frontend on local loopback port 3119.
The browser clock was fixed to 2 December 2026 in Australia/Melbourne. Demo mode
was enabled, every `/api/` request was intercepted (only a synthetic owner profile
was returned), and non-local requests were aborted. No real credentials,
production application, source data or source platforms were used.

The [script](acceptance.py) and [result](acceptance.json) capture these checks:

- Historical product explorer opens by keyboard. Source and signed-unit controls
  work by keyboard; source notes remain reachable and explain partial coverage.
- Source changes retain separate populations. Signed-unit ordering is repeatable
  across source switches. Known zero and unavailable figures remain distinct.
- Today changes the selected range to one date. A Return filter yields one CTB
  observation, signed units -2 and net revenue -45.45. Its full-selection CSV
  includes the selected source/date/basis/qualifications and no unrelated product.
- The actual-observation report accepts the explicit three-day URL range
  `actualFrom=2026-11-30&actualTo=2026-12-02`. Each of five metrics shows a known
  zero, an unresolved date and a recorded value. Its CSV contains exactly twenty
  records: three DAY points and one TOTAL for each metric. Totals are 11, 22, 33,
  44 and 55; unresolved figures remain empty rather than zero. Definition, version,
  status, generation time, timezone, provenance and qualifications remain present.
- At 1440px and 390px, controls and qualification text remain contained. At 390px,
  tables scroll internally to expose the remaining columns; the document itself
  does not overflow horizontally. Desktop and mobile screenshots were rendered
  and inspected. The browser reported no page errors.

Screenshots and downloaded synthetic CSV files remain outside the repository in
`/tmp/goldys-ranking-browser-evidence/`. Seven screenshots cover desktop/mobile
rankings, the filtered result, actual observations and mobile table scroll.

## Repeating the check

Requires Python Playwright with its Chromium installed, frontend dependencies and
an existing successful frontend production build. From `frontend/`, start only the
isolated local frontend:

```sh
bun run start --hostname 127.0.0.1 --port 3119
```

From the repository root, in another terminal:

```sh
python3 ops/audits/programme-browser-20261202/acceptance.py
```

Stop the local server afterward. The browser script never launches an application
or connects to a database. This recorded run used the webapp-testing skill's
`with_server.py` helper to start and stop that same local frontend automatically.

## Limits

This checks demo rendering and downloaded fixture snapshots, not production
permission grants, live REST values, ingestion or historical completeness. The
filtered ranking has one product; all-page backend ranking export and pagination
are covered separately by the semantic/API tests. No issued-report persistence,
delivery or external communication is exercised.
