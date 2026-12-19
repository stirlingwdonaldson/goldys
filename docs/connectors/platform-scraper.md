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
- A failed sign-in is sent as a `session` capture with no document, so the run shows as failed
  in ingestion health instead of going quiet. A failed request for one report is sent the same
  way under that report's name, and the remaining reports still run; a lost session stops the
  source.
- Delivery retries network errors and 5xx with backoff; 4xx (including 422) is final.

## Reports read

| Source | Report | Request | Figures | Checks before release |
|---|---|---|---|---|
| CTB | Live Food Cost workbook | `Report/ShowLiveFoodCostReport` (`weekIndex`, `periodDate`) → `DownloadReport/<folder>/<file>.xlsx` | Per outlet: food cost ratio (plain, ex promos, after wastage), purchases, kitchen revenue (plain, ex promos), promos, wastage, items sold. Complete days of the current week (today and later dropped), Week to Date, last full period, this period to date, year to date | Seven consecutive day columns; days sum to Week to Date for purchases, revenue and wastage; food cost ratio = purchases ÷ kitchen revenue in every column |
| CTB | Food P&L and stocktakes (COGS) | `FoodPLReport/GetReportDataByDateRange` (`startDate`, `endDate` ISO, `PLFoodReportId=-1`; read only, nothing saved) + `Stocktake/SearchStocktakes` (`start=0`, `limit=60`), stored together as one JSON document | Per complete Monday–Sunday week (last five): purchases, requisitions in/out, gross (inc. tax) and net (ex tax) revenue in total and per department, and where both stocks are counted opening stock, closing stock, COGS = opening + purchases + req in − req out − closing, COGS ÷ net revenue. Each stocktake's total value on its date (`stocktake:<id>`) | Departments sum to the gross and net totals; weeks are consecutive Monday–Sunday; each opening stock is the previous week's closing stock; every closing stock equals a stocktake total value |
| Lightspeed | Sales Summary | `GET /report/salesummary?DateFrom&DateTo&TabId&SiteID&TerminalID&hideDeleted` | Per day: sale count, net, tax, gross (inc. tax) | Every column's days sum to its TOTAL row; net + tax = total per day; headline total = table TOTAL; no repeated or out-of-range dates |
| Lightspeed | Taxes | `GET /report/taxes` (same query with `TabId=week`; `TabId=custom` returns HTTP 500. The dates are still honoured: on 19 December 2026 the Sale total equalled Sales Summary gross to the cent over 1-, 3-, 14- and 21-day windows) | Per sale type (Sale, Refund): net, tax, total for the window | Rows sum to the total row |
| CTB | Missing revenue dates | `Report/MissingRevenueReport` (`startDate`, `endDate` ISO) returns a report token in `Info`; `GET /aspx/DisplayReportXLS.aspx?r_id=<token>` returns the workbook | Per outlet: each date CTB holds no revenue for (`revenue-missing`, DAY) and the count for the window (`missing-revenue-days`, PERIOD) | Workbook date range equals the request; every outlet block lists dates or "No missing revenue", within range, no repeats; `Goldy's Tavern - DTP` present |
| Lightspeed | Reconciliation (Z report) | `GET /report/searchzreport?type=list&reportType=reports&siteId&registerId=0&staffId=0&fromDate=<d> 00:00:00&toDate=<d> 23:59:59`, paged with `page` (the `/report/zreport` page itself holds no data) | Per register close (`close:<number>`, dated by the close's own timestamp): counted, recorded and variance takings | counted − recorded = variance on every close; columns sum to the Total row; rows read equal the grid's item count |
| Lightspeed | Sales by category | `GET /report/salesummarybycategory?DateFrom=DateTo=<d>&TabId=week&TypeId=category&SiteID&TerminalID=0&hideDeleted=1`, one request per day (`TabId=custom` returns HTTP 500 here) | Per day and category (`category:<name>`): net, tax, gross, quantity | Positions run 1..n, names unique, net + tax = total per row; one report for every day |
| Lightspeed | Hourly sales | `GET /report/salesummarybyhour` (`TabId=week`, window dates) | Per day and hour (`hour:00`–`hour:23`): gross sales | One column per day of the window, no repeats; exactly the 24 rows 12 am–11 pm |
| Lightspeed | Refunds | `GET /report/refunds?ajax=refunds-grid&cboReason=&cboSite&cboUser=0&dateFrom=dateTo=<d>&hideDeleted=1`, per day, paged (`DateFrom`/`DateTo` are ignored by this report) | Per day: refund amount and count | Amount and count rows sum to the Total row; every page read |
| Lightspeed | Wastage | `GET /report/wastage?ajax=wastage-grid&cboReason=0&cboSite&cboUser=0&dateFrom=dateTo=<d>&hideDeleted=1&tags=`, per day, paged | Per day: net cost, tax, total cost, lost sales | Each column sums to the Total row; net + tax = total; every page read |

Period semantics: `DAY` is one complete day; `PERIOD` a closed range; `TO_DATE` a running
figure as of the capture's venue date (its identity includes that date, so each day's reading
is kept). A later capture of the same figure with a different value supersedes the earlier one;
an older or replayed capture never overwrites a newer reading.

CTB period headers are written `1/11/26 to 1/12/26`; the end date is exclusive (that column is
November). Live Food Cost purchases and revenue tax bases are not stated by CTB and are recorded
`UNKNOWN`. Food P&L purchases are invoice totals including GST (they equal
`canonical_invoice.total_amount` to the cent) and are recorded `INC_TAX`.

Lightspeed's paged reports are Yii grids: the `.summary` line (`1-10 of 57 items`) gives the page
count, every page is fetched, and the rows read must equal the item count. Multi-request reports are
stored as one JSON document of `{"pages": [{"path", "params", "html", "day"}]}`. Lightspeed's Sales
Summary and Hourly Sales **exclude refunds**; Sales by Category and the Reconciliation's recorded
takings include them.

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
| `PLATFORM_ONLY` | **Scraper-only data, no other source.** CTB kitchen revenue (plain, ex promos), promos, every food cost ratio, Food P&L COGS and COGS ratio (we compute only theoretical COGS), Lightspeed recorded takings and variance, Lightspeed wastage tax, total cost and lost sales, and CTB missing revenue dates for `Goldy's Tavern - DTP` |
| `DIFFERENCE` | Two different measures put side by side; the difference is reported, not judged (Lightspeed bar wastage against CTB kitchen wastage) |
| `NOT_COMPARED` | We hold related data but no comparison is wired yet, or the figure is for a CTB outlet that is not the venue |

Wired comparisons:

| Platform figure | Ours | Notes |
|---|---|---|
| Lightspeed Sales Summary gross, net, tax per day | Raw Lightspeed daily sales (`canonical_daily_sales`, `LIGHTSPEED`) **plus that day's refunds** from our sale items, as `lightspeed-daily-sales.*-before-refunds` | The portal excludes refunds and our export nets them; with refunds added back the two agree to the cent. `resolvedMinusOurs` carries resolved minus raw: the CASH OUT exclusion |
| CTB Food P&L weekly purchases (inc GST) | Sum of current `canonical_invoice.total_amount` by `invoice_date` over the week (`invoice.total-inc-tax`) | `OURS_MISSING` until the CTB invoice pull has run past the week's end |
| CTB stocktake values | Our stock count of the same stocktake | |
| Lightspeed counted takings per close | The same close's recorded takings | Variance beyond 0.05 is `DISAGREES` |
| Lightspeed category gross per day | Our Lightspeed sale items by `category_name` (`Products in multiple categories` = our `Multiple Categories`) | Per-category agreement is what makes our food/bev split comparable with Lightspeed's categories |
| Lightspeed hourly gross per day | Our Lightspeed sale items, refunds excluded, by hour of `sale_closed_ten_minute_time` | |
| Lightspeed refund amount per day | Our Lightspeed refund lines (`sale_type = 'Refund'`), sign reversed | |
| Lightspeed wastage net cost per day | CTB wastage cost (`canonical_wastage`) on the same date | `DIFFERENCE`: bar wastage and kitchen wastage are different things |

Where a day has any Lightspeed sale items, a category, hour or refund with none of ours is 0;
a day with no sale items is `OURS_MISSING`.

Not yet wired (`NOT_COMPARED`): Live Food Cost outlet purchases, Food P&L revenue by department,
opening and closing stock (covered by stocktake values), CTB wastage in Live Food Cost, Lightspeed
sale count, taxes by sale type, category net, tax and quantity, refund count, CTB items sold.

`GET /api/platform-figures/invoice-line-mismatches?from&to` (same resource) lists CTB invoices
whose current line totals differ from the header `amount_ex_tax` by more than 0.05: supplier,
number, date, header, line sum and difference.

## Running

```bash
# One-off dry run: write bundles to disk, send nothing
docker compose -f docker-compose.prod.yml run --rm platform-scraper \
  python -m scraper run --source ctb --out /tmp/captures
# Unit tests
cd platform-scraper && python -m pytest -q
```

CTB's budget calendar (`Invoice/GetBoard_BudgetCalendar`) is deliberately not read.
Only `Goldy's Tavern - DTP` is the venue among CTB outlets; `Goldy's - CTB`, `Goldy's - IR` and
`Goldy's Tavern` are leftovers whose figures are kept but never compared.

The Lightspeed layouts above were read on 16 December 2026 in the owner's signed-in browser. The
scraper's own sign-in (`YII_CSRF_TOKEN` → `POST /website/login`) first ran live on 17 December 2026
and was refused with HTTP 400. Lightspeed's login page answers 400 for a wrong email or password, an
unverified CSRF token and its reCAPTCHA anti-bot check alike, so the scraper now names the reason
from the response: `CREDENTIALS_REJECTED`, `CSRF_REJECTED`, `CAPTCHA_REQUIRED`, `PASSWORD_EXPIRED`,
`PASSWORD_RESET_REQUIRED`, or, after a 200, `OTP_REQUIRED`/`MFA_SETUP_REQUIRED` when Lightspeed
wants a sign-in code. The reason is in the scraper log and the retained `session` capture; the
response text itself is never logged. `CAPTCHA_REQUIRED` or a sign-in code means unattended sign-in
cannot work for this account as it stands.

The 17 and 18 December runs were `CSRF_REJECTED` because the scraper had lost its session cookie.
Lightspeed's login page sets a host-only `PHPSESSID` and, in the same response, deletes `PHPSESSID`
for `.my.kounta.com`, `.kounta.com` and `.test.kounta.com`. curl_cffi 0.17.1, which Scrapling 0.5.4
requires, also clears the host-only cookie when it applies those deletions, so the CSRF token was
posted without the session that issued it. `scraper/cookies.py` makes a deletion clear only the
domain it names, as a browser does. Recheck it when curl_cffi is upgraded: it raises at sign-in if
the method it replaces is gone.

Configuration: `PLATFORM_SCRAPER_TOKEN` (backend and scraper), `CTB_EMAIL`/`CTB_PASSWORD`,
`LIGHTSPEED_EMAIL`/`LIGHTSPEED_PASSWORD`, `LIGHTSPEED_SITE_ID` (96181), optional
`LIGHTSPEED_COMPANY_ID`, `SCRAPER_RUN_AT`, `VENUE_TIMEZONE`.

## Candidates found but not read yet

From CTB's app bundles (December 2026): `Report/ShowPurchasesToRevenueFoodCostReport`,
`Invoice/GetChartData_FoodCost{Week,Month,Year}`, `Invoice/GetBoard_FoodCostLiveCalendar`
(`month`, `year`), `FoodCostPredictor/GetFoodCostPredictorData`,
`Sale/GetBoard_SaleReportWithPeriodByDate`. CTB report tokens (`Info` of a `Report/Show*` call)
download through `/aspx/DisplayReportXLS.aspx?r_id=<token>`. Lightspeed: Comparison, Adjustments,
Purchases, Sales by product (`/report/salesummarybyproduct`, needs `CategoryID`) and by user.
