# Platform scraper (CTB and Lightspeed portal figures)

`platform-scraper/` reads the figures CTB and Lightspeed themselves report, so ours can be
checked against them, missing days can fall back to them, and figures we cannot compute are
still visible. It is a separate Python service built on
[Scrapling](https://github.com/d4vinci/Scrapling) (HTTP fetcher with Chrome TLS impersonation
and retries; no browser binaries). It runs daily at `SCRAPER_RUN_AT` (default 05:30 venue time).

## Path into the platform

1. The scraper signs in, downloads the report and extracts figures.
2. It posts one **capture bundle** per report to `POST /api/ingest/platform-figures`
   (`X-Webhook-Token: $PLATFORM_SCRAPER_TOKEN`). The bundle carries the portal's original
   document (base64 + SHA-256), the extraction outcome and the figures.
3. The backend stores the bundle byte-for-byte in `raw_record` (`fetch_method=SCRAPE`,
   `fetcher_identity=platform-scraper:<report>`), checks the digest, and records the figures
   in `canonical_platform_figure` (V159) in one transaction.
4. `GET /api/platform-figures/comparison?from&to` (resource `platform.figures`, owner only)
   puts each current figure beside ours.

Source systems are `CTB_PORTAL` and `LIGHTSPEED_PORTAL`, never `CTB`/`LIGHTSPEED`: portal
figures are a different kind of evidence from connector data and must not satisfy or disturb
existing CTB/Lightspeed logic and connector health. A capture too malformed to name its portal
is kept under `PLATFORM_SCRAPER`.

## Failure behaviour

- A report whose layout no longer matches is **never guessed at**. Tables are found by header
  labels and workbook rows by their labels; an unknown row or column, a missing TOTAL, or a
  failed reconciliation is an extraction failure. The bundle is still sent with the document,
  so the backend keeps the evidence and records a failed PARSED stage (HTTP 422).
- A failed sign-in or request is sent as a `session` capture with no document, so the run
  shows as failed in ingestion health instead of going quiet.
- Delivery retries network errors and 5xx with backoff; 4xx (including 422) is final.

## Reports read

| Source | Report | Request | Figures | Checks before release |
|---|---|---|---|---|
| CTB | Live Food Cost workbook | `Report/ShowLiveFoodCostReport` (`weekIndex`, `periodDate`) → `DownloadReport/<folder>/<file>.xlsx` | Per outlet: food cost ratio (plain, ex promos, after wastage), purchases, kitchen revenue (plain, ex promos), promos, wastage, items sold. Complete days of the current week (today and later dropped), Week to Date, last full period, this period to date, year to date | Seven consecutive day columns; days sum to Week to Date for purchases, revenue and wastage; food cost ratio = purchases ÷ kitchen revenue in every column |
| CTB | Food P&L and stocktakes (COGS) | `FoodPLReport/GetReportDataByDateRange` (`startDate`, `endDate` ISO, `PLFoodReportId=-1`; read only, nothing saved) + `Stocktake/SearchStocktakes` (`start=0`, `limit=60`), stored together as one JSON document | Per complete Monday–Sunday week (last five): purchases, requisitions in/out, gross (inc. tax) and net (ex tax) revenue in total and per department, and where both stocks are counted opening stock, closing stock, COGS = opening + purchases + req in − req out − closing, COGS ÷ net revenue. Each stocktake's total value on its date (`stocktake:<id>`) | Departments sum to the gross and net totals; weeks are consecutive Monday–Sunday; each opening stock is the previous week's closing stock; every closing stock equals a stocktake total value |
| Lightspeed | Sales Summary | `GET /report/salesummary?DateFrom&DateTo&TabId&SiteID&TerminalID&hideDeleted` | Per day: sale count, net, tax, gross (inc. tax) | Every column's days sum to its TOTAL row; net + tax = total per day; headline total = table TOTAL; no repeated or out-of-range dates |
| Lightspeed | Taxes | `GET /report/taxes` (same query) | Per sale type (Sale, Refund): net, tax, total for the window | Rows sum to the total row |

Period semantics: `DAY` is one complete day; `PERIOD` a closed range; `TO_DATE` a running
figure as of the capture's venue date (its identity includes that date, so each day's reading
is kept). A later capture of the same figure with a different value supersedes the earlier one;
an older or replayed capture never overwrites a newer reading.

CTB period headers are written `1/11/26 to 1/12/26`; the end date is exclusive (that column is
November). Purchases and revenue tax bases are not stated by CTB and are recorded `UNKNOWN`.

CTB's Food P&L closes each week with the first stocktake after it (the week of 7–13 December
closes at the 15 December count) and opens with the previous week's close. A week with no
later stocktake yet has no stock, COGS or ratio figures; the next day's run adds them.
CTB's Gross Profit / Food Cost Summary report (`Report/ShowFoodCostSummary`) is only emailed,
so it is not read. Food P&L purchases cover the whole venue and differ from the Live Food
Cost outlet purchases (14 December week to date: 1,873.30 against DTP 1,703).

Measured differences against our data: [platform discrepancies, 16 December 2026](platform-discrepancies-2026-12-16.md).

## Comparison statuses

| Status | Meaning |
|---|---|
| `AGREES` / `DISAGREES` | We compute the same figure; difference within / beyond 0.05 |
| `OURS_MISSING` | We compute it but have no value for that period: the platform figure is the fallback |
| `PLATFORM_ONLY` | **Scraper-only data, no other source.** CTB kitchen revenue (plain, ex promos), promos, every food cost ratio, and Food P&L COGS and COGS ratio (we compute only theoretical COGS) |
| `NOT_COMPARED` | We hold related data but no comparison is wired yet |

Wired comparisons: Lightspeed Sales Summary gross, net and tax per day against resolved
daily sales; CTB Food P&L weekly purchases against resolved inventory purchases (only once
the CTB invoice pull has run past the week's end, otherwise `OURS_MISSING`); CTB stocktake
values against our stock count of the same stocktake. Not yet wired (`NOT_COMPARED`): Live
Food Cost outlet purchases, Food P&L revenue by department, opening and closing stock (covered
by stocktake values), CTB wastage vs
canonical wastage, Lightspeed sale count vs sale transactions, Lightspeed taxes by sale type,
CTB items sold vs product sales.

## Running

```bash
# One-off dry run: write bundles to disk, send nothing
docker compose -f docker-compose.prod.yml run --rm platform-scraper \
  python -m scraper run --source ctb --out /tmp/captures
# Unit tests
cd platform-scraper && python -m pytest -q
```

Configuration: `PLATFORM_SCRAPER_TOKEN` (backend and scraper), `CTB_EMAIL`/`CTB_PASSWORD`,
`LIGHTSPEED_EMAIL`/`LIGHTSPEED_PASSWORD`, `LIGHTSPEED_SITE_ID` (96181), optional
`LIGHTSPEED_COMPANY_ID`, `SCRAPER_RUN_AT`, `VENUE_TIMEZONE`.

## Candidates found but not read yet

From CTB's app bundles (December 2026): `Report/ShowPurchasesToRevenueFoodCostReport`,
`Invoice/GetChartData_FoodCost{Week,Month,Year}`, `Invoice/GetBoard_FoodCostLiveCalendar`
(`month`, `year`), `Invoice/GetBoard_BudgetCalendar`, `FoodCostPredictor/GetFoodCostPredictorData`,
`Sale/GetBoard_SaleReportWithPeriodByDate`. Lightspeed: Reconciliation (`/report/zreport`,
loaded separately from its page), Sales By category, Hourly Sales, Comparison, Wastage, Refunds.
