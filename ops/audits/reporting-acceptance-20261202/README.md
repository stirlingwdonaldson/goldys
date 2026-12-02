# Reporting acceptance: owner-session procedure

Prepared 2 December 2026 against PR 293 / main `d73e5cdf`. This is preparation, not production acceptance. No source capture, recovery, target edits, mappings, permission changes or issuance is part of this procedure. Execute production steps only in a separately authorized owner-controlled session. Keep credentials/cookies in the browser; never save a HAR, request headers or session storage.

## Evidence setup

Copy [the empty evidence template](evidence-template.json) into a private directory on the owner's laptop (directory mode 0700 / files 0600 where supported). Keep results outside Git and shared drives. Store only authorized response bodies, report downloads and cropped screenshots needed for comparisons; exclude people/contact details and unrelated requests. Hash exact saved bytes with SHA-256. The template contains no production data and deliberately starts `not_run`.

Record the deployed version supplied by the operator, browser/demo mode, timezone, existing permission context (resource grants, never identity secrets), authorization scope, start/end times and every selected range/filter. Do not infer deployed version from this checkout. Use Australia/Melbourne business dates. Mark each case pass/fail/blocked/not_observed with evidence paths, hashes and residuals; an absent example is not a pass. Export success does not certify source completeness.

Use browser developer tools Network → Response to save only relevant JSON bodies. Do not use “Copy as cURL” or export all network traffic. Record response `generatedAt` where present and local request/response times. Hash after saving; do not normalize or rewrite the original evidence file. Compare with the same response the screen/export consumed, not a new API call made later.

## 1. Source-qualified product rankings

Open Dashboard → Explore historical products by source. Check Lightspeed and CTB separately for 2025-01-01–2025-12-31 and 2026-11-23–2026-11-29. The 2025 range intentionally exposes populated-but-incomplete history; do not expect the prior audit counts to remain current.

1. Capture `/api/dashboard/product-rankings` response selection, source, `generatedAt`, `basis`, notices, matchingGroups, observedDays and page/limit. Verify visible rows by native source identity, signed units and revenue. An absent product is not zero. Product names are labels, not cross-source identities. Do not add sources together.
2. Switch Revenue / Signed units, record ordering. Net is allowed only when the response supports it; otherwise show explicit gross. Retain signed returns/modifiers. Find an observed tie and confirm stable identity ordering across repeat reads of unchanged data; if no tie exists, record not_observed and reference the local fixture test. Do not create synthetic production records.
3. Select a literal name filter; confirm scope in response and download. For a range with more than 20 matching groups, navigate the next page and check boundaries/duplicates. Pagination across separate live snapshots can shift under ingestion: record generation times and compare against a common export snapshot before calling this a defect.
4. Choose **Export fresh full ranking**. Capture its request (`export=true`) and JSON response separately. Compare CSV to that response: every selected group, order, units, revenue, basis, source, dates, generation time and qualifications. The CSV is built from this fresh all-group response, not the previously displayed page. A newer total alone is not a parity failure; record the change and recompare within one snapshot. An empty export has a scope/qualification record, not a fabricated product.
5. For a known observed return, verify its negative signed units in UI/JSON/CSV. If missing and zero examples are available, verify distinct rendering and blank versus numeric-zero CSV cells. Do not infer zero from absence.

Read-only boundary checks use the same authenticated browser: unknown source/order, reversed dates, page -1 or limit 101 must fail visibly (400). Ranking accepts at most **3,661 inclusive days**; do not confuse this with actual-observation's 366-day limit. Validate extremes locally first; avoid a large production request solely to exercise a bound. Record unchecked production bounds explicitly.

## 2. Arbitrary-date actual observations

Open `/weekly-report?actualFrom=2026-11-23&actualTo=2026-11-29`, then a cross-month range such as 2026-10-30–2026-11-02. In **Actual observations for any date range**:

1. Capture `/api/reports/actual-observations?from=…&to=…`. Verify five rows: net sales, evidenced GST, gross sales, recorded payments and invoice purchases. Payments are not extra sales; purchases are not consumed COGS. Preserve each metric's own source/date basis and qualification.
2. Open daily observations and source notes. Compare per-date values/status/provenance and known subtotals to the selected response. Missing/unresolved/not-received and observed zero remain different. A known subtotal does not imply all dates or source identities arrived. Retain mixed/unknown authority and current-feed qualification where present.
3. Download **selected observations CSV** without refreshing/changing range. Verify definition/version/status/timezone/generation time, metric/field/unit/grain/date/value/status, provenance and notices against that exact selected response. Include both daily and total points; never fill blank values. If a refetch occurred, use the new selected response and timestamp or repeat the case.
4. Locally exercise 1 day, 366 inclusive days (2025-12-02–2026-12-02), and rejected 367 days (2025-12-01–2026-12-02), reversed dates and invalid dates. In a separately authorized production session use a single-day read and one bounded cross-month read; retain local boundary evidence unless larger production reads are explicitly included. Today/future scope must remain qualified.

## 3. Weekly report and Excel

Open `/weekly-report?from=2026-11-23&weeks=1` (Monday through Sunday). Capture `/api/reports/weekly?from=2026-11-23&weeks=1`. Repeat a two-week cross-month selection if included in authorization.

1. Confirm selected week, Melbourne timezone, definition/source notes and generation time; compare summary and expanded field tables to that response, including seven daily columns and totals. Mixed sources must not be presented as one authority. Missing costs, stock variance and actual COGS remain unavailable/qualified; do not reinterpret theoretical costs or dated counts.
2. Download **Excel** from the same selected response. Check Weekly summary, each dated week, Field notes, Wastage reasons, Stock counts and Targets sheets. Compare underlying cell values/status notes, not displayed rounded strings alone. Blank is unavailable; numeric zero is observed zero. Preserve effective targets from the selected response, but **do not edit targets**.
3. Match source notes and qualifications to UI/API; verify report dates and generated time. Reopening a live report may change results: these downloads are not retained issued versions. A source correction does not authorize overwriting an earlier evidence artifact.
4. Monday-only start and 1–13-week bounds are covered locally; invalid Tuesday start and 0/14 weeks must fail visibly. No broad production query is required solely for bounds.

## 4. Access and residual review

Check logged-out reads in an isolated browser session: APIs must return 401 without data. With an **existing**, explicitly authorized restricted account, test each report and download denial (403/not permitted), including missing operand permission; no stale prior authorized data or usable export should remain. Do not create accounts or grants to finish this test. If no such session exists, record production denial as blocked; mocked 403 and backend permission tests are only local evidence. Owner access alone proves no manager policy.

Classify residuals: same-response parity defect; changing-snapshot difference; source/control gap; permission failure; not-observed fixture case. Preserve before/after evidence; do not “fix” data during acceptance. Stop a flow on unexpected disclosure or failed access control. A passing UI/export case is separate from independent financial reconciliation and owner business acceptance. Sign-off identifies tested scopes and unresolved holds, never “all data complete”.

## Local reproduction and limits

The [existing demo browser script](../programme-browser-20261202/acceptance.py) intercepts every API request, blocks external origins and covers rankings/actual CSV, keyboard use and contained mobile tables. Its fixed `/tmp/goldys-ranking-browser-evidence` output is synthetic. Run only against an isolated loopback frontend, never production. The existing weekly browser spec and export unit tests add Excel, denial and missing-state checks. The retained-real-week browser case is environment-gated; no private input is authorized here.

Use Bun in `frontend/`, installed dependencies matching `bun.lock`, and a local build. The coordinator serializes this with backend tests:

```sh
bun run build
python3 /home/stiring/.codex/skills/webapp-testing/scripts/with_server.py \
  --server 'bun run start --hostname 127.0.0.1 --port 3119' --port 3119 \
  -- python3 ../ops/audits/programme-browser-20261202/acceptance.py
bun run test -- lib/product-ranking-export.test.ts lib/actual-observation-report.test.ts lib/weekly-report-export.test.ts
bun run test:browser -- tests/browser/weekly-report.spec.ts
```

The helper path is this VM's installed webapp-testing skill, not an application dependency. Use a sanitized process environment with no production service credentials. Record actual commands/results separately in [local verification](local-verification.md). Demo/fixture results do not establish deployed values, real grants, first-use, source population or business acceptance.
