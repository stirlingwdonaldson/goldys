# Source Access & Ingestion Paths

The separately guarded [2025/2023 historical recovery](../operations/lightspeed-history-recovery.md)
adds thirteen original hashes, missing-only insertion and fourteen reviewed financial corrections.
Existing metadata and bitemporal history are preserved.

The explicit five-file Lightspeed historical repair is documented in
[`../operations/lightspeed-five-day-repair.md`](../operations/lightspeed-five-day-repair.md).
Its authenticated preview/apply routes are separate from scheduled webhooks; they
never run automatically and do not change source reports or schedules.

How each Phase 1 source is reached and what data it exposes. This is the
discovery reference for the connector adapters — it records login flows,
endpoints, and export mechanics, **never credentials**. Credentials are supplied
as environment variables and are gitignored (see `.env.example`). All access is
read-only: the platform never writes back to a source system (per
`system-context.md`).

## Summary

| Source | Access | Auth | Path the platform uses today |
|---|---|---|---|
| Lightspeed (O-Series / Kounta) | Back office is server-rendered (no usable public API on this plan); Lightspeed Insights (Looker) can email/webhook scheduled reports | Email + password form (back office) | Scheduled Insights reports pushed to `POST /api/ingest/lightspeed`, `/lightspeed-products`, `/lightspeed-zreport`, `/lightspeed-payments`, `/lightspeed-deleted-sales`, `/lightspeed-sale-items` (token-gated webhooks). The back-office CSV scrape below is the documented fallback |
| Cooking the Books (CTB) | Authenticated internal AJAX endpoints (ASP.NET MVC + ExtJS; no public API) | `POST /Account/Login` → session cookie | `CtbConnector` pull (daily 4am + "run now"), Custom Invoice Export CSV + invoice PDFs via the SFTP drop (`CtbSftpPull`), or CSV upload to `POST /api/ingest/ctb-invoices` |
| OpenTable | GuestCenter only; partner-gated API. GuestCenter's own JSON endpoints back its reports | Human sign-in (GuestCenter → Okta → password + hCaptcha) in a live view of the VM's browser | Assisted session (primary): owner signs in from Data health, then the backend pulls reservations, reviews and menu items from the JSON endpoints (off unless `OPENTABLE_API_ENABLED`). Fallback: rich CSV exports posted to `POST /api/ingest/opentable-reservations`, `/opentable-reviews`, or `/opentable-menu-items` (token-gated webhooks, or in-app multipart upload); the thin `POST /api/ingest/opentable` is deprecated (raw-only). See [`opentable.md`](opentable.md) |
| Tanda | Official v2 REST API; public OpenAPI verified 26 November 2026 | Personal bearer token in a private mounted file | GET-only `tanda-api` capture; V128 raw-page receipts guard present roster/worked publication; unproven absence/revisions and legacy state hold the entire refresh. Native team IDs remain separate from labels. Optional startup/hourly refresh; see [Tanda setup](tanda.md). Deputy is retired |
| CTB and Lightspeed portals (reported figures) | Same web apps, read by the separate `platform-scraper` service (Scrapling) | CTB and Lightspeed back-office sign-in (the owner's own Lightspeed login) | Daily capture bundles to `POST /api/ingest/platform-figures` as `CTB_PORTAL` / `LIGHTSPEED_PORTAL`; cross-check and fallback only. CTB: Live Food Cost, Food P&L with stocktakes, Missing Revenue dates. Lightspeed: Sales Summary, Taxes, Reconciliation, Sales by Category, Hourly Sales, Refunds, Wastage (layouts proven 16 December 2026 in the owner's browser; the scraper's own Lightspeed sign-in first ran live 17 December 2026). See [`platform-scraper.md`](platform-scraper.md) |
| MarketMan (history only) | Buyer-portal internal API + official API v3 (`api.marketman.com/v3`) | Session cookie (buyer portal) or `AUTH_TOKEN` header (v3) | Not built. One-time historical pull of pre-CTB numbers, see [`../decisions/marketman-history-only.md`](../decisions/marketman-history-only.md) |

## Lightspeed (O-Series / Kounta)

Base: `https://my.kounta.com`

Ordinary processing webhooks retain a RUNNING ingestion run after raw capture until
terminal processing evidence; interrupted processing is exposed on restart. Raw-only
Z-report capture remains distinct from publication. Unsafe broad sale-item replay is
held before scanning: use separately reviewed exact-raw, insert-only recovery instead.
See [ingestion reliability and recovery limits](../plans/ingestion-reliability-2026-12-02/README.md).

The date-free product-sales webhook (`/api/ingest/lightspeed-products`) retains its exact
raw payload, then records a failed PARSED stage and a terminal partial run with
`PROCESSING_PARSED_FAILED`. It returns `UNVERIFIED_PRODUCT_REPORT_SCOPE` with static
guidance and publishes no product-day facts. The retained product-sales CSV has no
reporting date or site; delivery time and synthetic envelope date fields do not
establish scope. Re-enabling publication requires verified original report/envelope
or configuration evidence for the reporting period, timezone and site. Existing
historical attribution is unchanged and needs separately reviewed correction evidence.

### Public REST API (plan-gated, not currently used)

- Base `https://api.kounta.com/v1/`; docs at `https://apidoc.kounta.com`.
- Auth: Basic `client_id:client_secret` (dev) or OAuth 2.0 (prod). Token at
  `POST https://api.kounta.com/v1/token`.
- Rate limits: 60 req/min (Basic), 180 req/min (OAuth); a 429 carries
  `X-Ratelimit-Reset`.
- Pagination: 25 per page; follow the `X-Next-Page` header (a full URL). List
  endpoints return abridged records; GET by id for the full record.
- **Plan gate:** "Raw API access" is a paid add-on at **+$169/month**. On this
  account `POST /addon/checknewapp` passes, but `GET /integration/newapp`
  returns **403 "You don't have access to this page!"**. The account predates
  the Lightspeed rebrand (when the Kounta API was free); ask support
  (`o-series.support@lightspeedhq.com`) to re-enable it, or keep the back-office
  pull below.

### Back-office session (the working path)

1. `GET /login`, then parse `csrfTokenValue` from the page.
2. `POST /website/login` with `email`, `password` and `YII_CSRF_TOKEN` → session cookie.
3. `GET /profile` → company list.
4. `POST /profile/changecompany?id=<companyUUID>` → bind the session to the company.

Other server-rendered pages (data embedded in the HTML): `/features` (add-ons),
`/integrations`, `/site/update` (site info), `/product?page=N` (products),
`/tax`, `/pricelist`, `/site/registers`, `/site/printers`, `/wastage`,
`/promotion/scheduled`, `/inventory`, `/site/dashboard`. Grid pages carry
`totalItemCount="…"` on the grid div for pagination.

- **Sales Feed** (raw sales, transaction-level) — `GET /sale`. Export via
  `#btnReportExport` → downloads `sales_feed_YYYYMMDD_export.csv`.
  Columns: `SaleID, SaleNo, SaleDate, SiteName, TerminalName, CustomerName,
  Operator, Notes, LinkedSaleID, Net Amount, Tax Amount, Tip, Total`.
  One row per transaction; `Total = Net + Tax + Tip` (Tip is 0 in current data).
- **Reports** (Reports menu):
  - `/report/salesummary` — Sales Summary (daily totals).
  - `/report/salesummarybyproduct` — "Sales By" (line items: product, qty, amount).
  - `/report/zreport` — "Reconciliation" (Z-report / end-of-day). Raw webhook
    ingest is wired (`POST /api/ingest/lightspeed-zreport`,
    `fetcher_identity=lightspeed-zreport`, delivered via a scheduled Looker
    report); the daily-total parser is deferred until the report's CSV columns
    are confirmed.
  - `/report/salescompare`, `/report/taxes`, `/report/refunds`, etc.
- **Date scoping** — the Sales Feed "Filter" (`#btnSearch`) sets the range; the
  default export is the current period.

Notes:

- The UI table shows a `Payments Surcharge` column the CSV export does not
  include; the CSV has `Notes`/`LinkedSaleID` (refund/void linkage) instead.
- CSV cells are quoted, and `Notes` can contain embedded newlines — a CSV
  parser must handle quoted multi-line fields.
- CTB has a Kounta/Lightspeed integration (see below), so POS sales may already
  flow into CTB — a cross-check target, not the source of truth.

## Cooking the Books (CTB)

Invoice SFTP failures and bounded recovery are described in the
[25 November recovery procedure](../operations/ingestion-recovery-2026-11-25.md).
Unchanged permanently held files are not automatically processed again. Demonstrably
transient processing failures have a persisted finite retry budget; ordinary manual
polling follows the same admission policy. An exact terminal-delivery retry requires
connector write permission, actor, reason and the current delivery version. In-flight
attempts cannot be reopened by elapsed time or restart. Corrected bytes form distinct
evidence and do not resolve the original incident. Raw delivery references and processing
outcomes remain visible independently of the daily revenue pull. See the
[current recovery gates](../operations/processing-failure-recovery.md) and
[delivery recovery decision](../decisions/0008-persisted-delivery-recovery.md).

Base: `https://web.cookingthebooks.com.au`

ASP.NET MVC + ExtJS single-page app. No documented REST API; every data call is
an MVC controller/action returning JSON.

- **Login** — `GET /Default/Login` (fields `#login-email`, `#login-password`,
  `#btn-login`), or programmatically `POST /Account/Login` with form fields
  `userEmail` + `userPassword`. Success sets an ASP.NET session cookie (no CSRF
  token observed). Subsequent calls need only the cookie plus headers
  `X-Requested-With: XMLHttpRequest`, `Referer: <base>/Default/Home2`,
  `Accept: application/json`.
- **Envelope** — most actions return
  `{"data": <payload>, "message": {"IsSuccess": bool, "Info": str}}`
  (some return `data` at top level, or a bare array for tree data). Requests
  are `application/x-www-form-urlencoded` POST (GET 302s/404s).
- **Pagination** — list endpoints take `start` + `limit` and return `totalCount`.

Key endpoints (from a full crawl: 1386 actions across 127 controllers):

| Domain | Endpoint | Returns |
|---|---|---|
| Daily revenue | `Revenue/SearchRevenues` (`start`,`limit`) | daily revenue entries ("SALES" summary) |
| Daily revenue detail | `Revenue/GetRevenueDetailByDateRange` (`startDate`,`endDate`) | revenue by day |
| POS sale items | `Sale/SearchSaleItemsByDateRange` (`fromDate`,`toDate`,`searchType`) | ingested POS line items (rolling 90d default) |
| Variance | `Sale/GetVarianceReportData` / `ExportVarianceReportToExcel` | POS-vs-expected variance (CTB already computes it) |
| Sales issues | `Sale/DetectSalesIssues` | detected sales problems |
| Invoices (purchases) | `Invoice/SearchInvoices` (`start`,`limit`) | supplier invoices (COGS) |
| Missing revenue | `Report/MissingRevenueReport` | dates with no revenue entry |

Reference/master data also pulled (105 endpoints): suppliers, stock, recipes,
stock orders, stocktakes, wastage, business departments, currencies, UoMs, etc.

### Endpoints to add next (inventory / purchasing / food cost)

List endpoints page with `start` + `limit` and return `totalCount`; `GetAll*`
endpoints return the full array in one call. Row counts are from the 2026-08-25
sample pull (verified live 2026-10-08; counts have grown since — see the note
below).

| Domain | Endpoint | Params | Returns |
|---|---|---|---|
| Invoices | `Invoice/SearchInvoices` | `start`,`limit` | supplier invoices (784) — a second path to the CSV upload |
| Sale↔recipe links | `Sale/SearchDistinctSaleItemsForLinkingWithRecipes` | `start`,`limit` | POS item → recipe link (`saleItemStockCode`, `recipeId`, `recipeName`, …) |
| Recipes | `RecipeBook/GetAllRecipes` | — | recipe master (486) |
| Stocks | `Stock/SearchStocks` | `start`,`limit` | stock-item master (1,030) |
| Suppliers | `Supplier/GetAllSuppliers` | — | supplier master (87) |
| Stocktakes | `Stocktake/SearchStocktakes` | `start`,`limit` | stocktake headers (18; no line items) |
| Wastage | `WastageRecord/SearchWastageRecords` | `start`,`limit` | wastage headers (58; no line items) |
| Stock orders | `StockOrder/SearchStockOrders` | `start`,`limit` | purchase-order headers (219); canonicalised as `canonical_stock_order` since December 2026 — header only (supplier, date, total, status, invoice ref), no line detail endpoint known |
| Statements | `ProformaInvoice/SearchStatement` | `startDate`,`endDate` | supplier statements (152) — **not paged**, see note |

Reference/master data (small, slow-changing): `BusinessDepartmentActivity/GetAllDepartments`
(2), `BusinessDepartmentActivity/GetAllActivities` (8),
`StockCategory/GetAllStockCategories` (47), `UnitOfMeasurement/GetAllUOMs` (8),
`UnitOfMeasurement/GetAllDistinctSupplierMeasurements` (39),
`MeasurementConversion/GetAllMeasurementConversions` (64),
`RecipeCategory/GetAllRecipeCategories`, `Setting/GetCompanyInformation`.

### Historical line-detail backfill — `ctb-detail-backfill`

The header-only datasets above have detail endpoints, ingested to the raw ledger by a
one-off backfill connector (`ctb-detail-backfill`, gated on `app.ctb-detail-backfill=true`),
fetcher identities `ctb-stocktake-detail`, `ctb-wastage-detail`, `ctb-recipe-ingredients`,
`ctb-recipe-cost`. Recipe cost (`ctb-recipe-cost`) is canonicalized by the recipe-composition slice
(D); recipe ingredients (`ctb-recipe-ingredients`) are canonicalized by the recipe-ingredients
slice, replayed from the existing raw ledger by a flag-gated runner
(`app.recipe-ingredients-canonicalize=true`). Stocktake headers and every advertised detail page are now pulled and canonicalized by the scheduled `CtbConnector` on each run; `CtbStocktakeConnector` repeats this at 6pm for counts dated in the last seven days. The existing raw-only detail remains audit evidence; fresh pulls attach `stocktake:<id>` references and flow through the resolved observation view. Wastage detail is
also pulled by the scheduled `CtbConnector` for the newest 60 wastage records each run and
canonicalized into `canonical_wastage` (see "Wastage" below); older records come from this backfill
with raw evidence retained. The legacy `app.stock-wastage-canonicalize=true` individual-page replay is withheld before scanning or writing; see [inventory parent publication and replay limits](../operations/inventory-parent-publication.md).

| Domain | Endpoint | Params | Returns |
|---|---|---|---|
| Stocktake lines | `Stocktake/GetStocktakeDetailByStocktakeId` | `stocktakeId`,`start`,`limit`,`isDisplayAll=true` | counted lines (`qtyCount`/`qtyCount1-4`, custom UOM, `stocktakeDetailCost`, `subTotal`, `stocktakeAreaName`, `stockCode`/`stockDesc`, `recipeId`, `supplierName`) — paged, one raw record per page |
| Wastage lines | `WastageRecord/GetWastageRecordDetailByWastageRecordId` | `wastageRecordId`,`start`,`limit` | per-item line (`quantity`,`cost`,`reason`,`recipeId`,`unitSize`,…) — paged by `totalCount`, one raw record per page |
| Recipe ingredients | `RecipeBook/GetIngredientsIncludingSubRecipeIngredients` | `recipeId` | ingredient line (`costPerQty`,`costPerUnit`,`portionWeight`,`isSubRecipeIngredient`,`isBrokenLink`,…) — one request per id |
| Recipe cost (batched) | `RecipeBook/GetSelectedRecipeFullRecords` | `recipeIds` (JSON array), `recipeFolderIds=[]` | CTB derived cost per recipe (`costPerPortion`,`costPerPortionIncludingLabour`,`totalCost`,`portionSize`) — one batched call |

`GetSelectedRecipeFullRecords` requires `recipeIds` as a JSON array **and** `recipeFolderIds=[]` —
without the folder ids it returns a server-error envelope. `Statement/GetStatementDetailByStatementId`
returns a non-JSON XHTML page (both `Statement/` and `ProformaInvoice/` paths) and is not ingested:
the underlying invoices are already covered by the CSV/PDF pipeline.

### Wastage (captured live 2026-10-23)

Each fresh parent capture validates explicit integer advertised totals, all page
occurrences, native parent/detail IDs and conflicting repeated observations before
atomic publication. Missing/malformed arrays or totals and incomplete pages retain
raw evidence and fail visibly. Identical observations preserve the first raw lineage;
reason and missing cost values remain intact. This validates transport, not source
completeness or absence/deletion authority. Newest-60 polling is unchanged; deploying
these checks does not replay historical raw pages.

Captured from the CTB web app (Revenue → Wastage Records, opening one record):

- **List:** `POST /WastageRecord/SearchWastageRecords` with
  `keyword=&fromDate=…&toDate=…&searchType=-1&start=0&limit=50`. Headers only: `wastageRecordId`,
  `wastageRecordDescription` (free text, often contains a date), `isActive`, `outletName`, `total`,
  `createdBy`, plus `totalCount`. Ids come back newest first. There is **no date field** on the
  header. The connector sends only `start`/`limit`. The header count tracking the site (58 → 112 → 149) suggests
  that returns the full list, but the date/`searchType` filters have not been tested when omitted.
- **Detail:** `POST /WastageRecord/GetWastageRecordDetailByWastageRecordId` with
  `start=0&limit=50&wastageRecordId=<id>`. Rows: `wastageRecordId`, `wastageRecordName`,
  `wastageRecordDetailId`, `stockSupplierId`, `recipeId`, `stockDesc`, `supplierName`, `quantity`,
  `cost`, `reason`, `peopleInvolved`, `recordDate`, `unitSize`, `isActive`, `stockUnit`,
  `unitOfMeasurementName`, plus `totalCount`.
- `recordDate` is a long-form English date (`"Wednesday, 21 October 2026"`), not ISO.
- `recipeId` is `-1` for a plain stock item (no recipe); it is stored as null.
- `cost` is **per stock unit**: a line's value is `quantity × cost`, and the sum over lines equals
  the header `total` (record 149: 0.5×40 + 0.5×56.65 + 4×26.5 = 154.325).
  `resolved_inventory_observation` (V99) reports waste `unit_cost = cost` and
  `source_value = quantity × cost`; before V99 it showed the per-unit cost as the line value.
- Templates (`WastageTemplate/GetWastageTemplates`, `GetWastageTemplateByTemplateId` with
  `templateId`) are pre-filled forms, not wastage, and are not ingested.
- Known gap: a line deleted in CTB disappears from the detail response, and the existing
  `canonical_wastage` fact is not closed. Not observed yet; revisit if CTB totals drift from ours.

Historical flattened recipe-ingredient scope (v1) — the complete-recipe refresh below supersedes these limitations only for successfully refreshed recipes:

- **No sub-recipe cost roll-up.** `GetIngredientsIncludingSubRecipeIngredients` returns each
  sub-recipe's *own* quantities, with **no field for how much of the sub-recipe the parent uses**,
  so a true ingredient-level cost (scaling sub-recipe quantities into the parent) cannot be computed
  yet. v1 stores the composition (main + sub-recipe lines, raw qty/unit, CTB cost, supplier,
  `is_sub_recipe`) and leaves the roll-up to a later slice. A short spike probing
  `RecipeBook/GetJITRecipeTreeNodes` (live-only, no captured schema) may reveal a usage quantity; no
  production writes depend on it.
- **No ongoing/incremental freshness.** v1 backfills from the *existing* raw ledger only. The
  one-off `ctb-detail-backfill` is not scheduled, so new/changed ingredient lines do not arrive
  until a daily-incremental detail schedule exists (Slice-A future work).

Notes:

- **Verified live 2026-10-08** (counts have grown ~2 months since the Aug sample:
  invoices 784→1,132, recipes 486→661, stocks 1,030→1,175, suppliers 87→109,
  stocktakes 18→27, wastage 58→112, stock orders 219→452, statements 152→251).
- `ProformaInvoice/SearchStatement` ignores `start`/`limit` and returns the full
  date-range list in one response — it must not be paged.
- `Sale/GetVarianceReportData` works with `stocktakeStartDate` and `stocktakeEndDate` (ISO, both
  real stocktake dates), verified 4 November 2026: 407 rows for 19–26 October in `data.items`.
  It failed earlier because `fromDate`/`toDate` were sent. `tsoh` is expected stock and
  `variance` is `endCount − tsoh`. The full request and its limits are in
  [issue 457](https://github.com/stirlingwdonaldson/goldys/issues/457).
  Since December 2026 the full CTB pull fetches it (`ctb-stock-variance`, reference
  `stock-variance:<start>:<end>`) between consecutive usable stocktakes that closed in the last
  35 days. Pages hold 1,000 rows; `requestNewDataset` is true only on the first page. See the
  [decision](../decisions/2026-12-23-stock-variance-food-bev.md).
- `Report/MissingRevenueReport` (`startDate`, `endDate` ISO; other parameter names are ignored
  and give today only) returns a **report token** (a hex id in `Info`). The workbook is
  `GET /aspx/DisplayReportXLS.aspx?r_id=<token>`, one block of missing dates per outlet. Read by the
  platform scraper since 16 December 2026. `Revenue/GenerateCSVMissingRevenueDates` also returns a
  token, but neither download path serves it.

- CTB is owned by Quantaco (an analytics competitor) — no public/partner API is
  expected to be forthcoming; treat the internal AJAX endpoints as the ingestion
  path, behind the connector port so it can be swapped for a CSV/manual fallback.
- `Sale/SearchSaleItemsByDateRange` is the overlap with Lightspeed: CTB ingests
  POS sales (via its Kounta/Lightspeed integration) as sale items that can be
  matched to Lightspeed transactions — and it already produces a variance
  report, a useful cross-check for this platform's own reconciliation.
- **Permission-denied responses.** A failed permission check is still a JSON
  envelope, but with `IsSuccess: false` and `Info` (and `message.Info`) carrying
  the HTML string `"<p><b>You don't have authority to perform this action.</b></p>…"`.
  The connector must treat this as a distinct permission failure, not a parse
  error or a generic fetch failure.
- **No accounting export is configured.** Every `*/GetIntegrationConfiguration`
  (Xero, Square, NetSuite, Micropower, Neto, Shoebooks, Adept) returns an empty
  configuration, so CTB is not pushing invoices to any accounting system.

## MarketMan

Inventory, purchasing, recipe-costing and menu-engineering system. Buyer portal
at `https://buyer.marketman.com`; Goldy's has been a customer since 2022-08-02.
Integrations: **Kounta** (POS) and **Deputy** (labour) — so some figures are
derived from those systems and are cross-checks, not original records.

**Status: history only.** MarketMan is kept for old (pre-CTB) numbers and only
needs to be pulled once, not ingested on a schedule. It still showed live
orders and sales at the 2026-09-03 capture, so a future job is flagged to
determine when the business migrated from MarketMan to CTB (CTB was adopted
~May 2026; MarketMan goes back to 2022).

- **Buyer-portal internal API** (what was captured): mostly
  `POST /api/<Controller>/<Action>` with the logged-in session cookie. Responses
  use the envelope `{IsSuccess, ErrorMessage, ErrorCode, ErrorMessages, …payload}`.
  Login is `POST /api/Auth/BuyerLogin`.
- **Official API v3:** `https://api.marketman.com/v3`. Get a token from
  `POST /buyers/auth/GetToken` with `APIKey` + `APIPassword` (issued by MarketMan
  support) and send it as the `AUTH_TOKEN` header. Not requested yet; the stable
  production path once keys are issued.
- **Key endpoints (high value):** `ItemsPurchases/GetItemsPurchasesData2`
  (purchase catalogue), `Vendors/GetVendorPricesInit2` (supplier prices),
  `Reports/GetPriceChangesReport` (price history), `Vendors/GetVendorListInit`
  (suppliers), `Orders/GetOrderHistoryInit_Not_HQ` + `Orders/GetReceiveOrderInit`
  (orders), `Docs/GetDocsListInit2` + `Docs/ScannedInvoicesInit` (invoices),
  `ItemsProductions/GetItemsProductionsInit` (prep/sub-recipes),
  `ItemsSales/GetMenuItemsWithModifiers` (menu items),
  `Inventory/GetInventoryValueReport` (stock on hand),
  `Inventory/GetWasteEventsDataInit` / `Reports/GetWasteReportInit` (waste),
  `ActualTheo/GetActualTheoCountsByBuyer` (actual vs theoretical),
  `Cogs/GetCOGSAndGPReporPOSCategoryInitMS` (COGS/GP), `DashBoardNew/GetPOSFeed`
  (sales as MarketMan received them from Kounta).
- **Blocker — recipe ingredient lines:** `GET /api/Items/GetItemDetails` (the
  per-item `Item.SubItems` ingredient list) returns
  `{"IsSuccess": false, "ErrorMessage": "Permissions denied", "ErrorCode": 57}`
  until an Admin grants the **View Recipes** permission (`CanViewRecipes`). This
  is a permission problem, not an auth or code problem.

## Security

- Credentials live in env vars (`LIGHTSPEED_EMAIL`, `LIGHTSPEED_PASSWORD`,
  `CTB_EMAIL`, `CTB_PASSWORD`, `MARKETMAN_EMAIL`/`MARKETMAN_PASSWORD` or
  `MARKETMAN_COOKIE`, `MARKETMAN_API_KEY`/`MARKETMAN_API_PASSWORD`) and are never
  committed.
- Access is read-only; no connector writes to a source system.
- Connector session cookies/state are ephemeral and never logged.
- Agents can look at CTB and Lightspeed in a signed-in browser on the VM, using separately
  stored logins: see [portal access](../agents/portal-access.md).

### Complete recipe observations (2026-10-23)

The existing CTB pull can additionally refresh complete recipe definitions and the
folder/outlet catalog with `CTB_RECIPES_ENABLED=true` (default false, staged rollout).
It shares the current connector session and source run lock; there is no second
registered CTB connector and no widening of the ingestion port.

| Endpoint | Raw identity | Parameters / purpose |
|---|---|---|
| `RecipeBook/GetRecipeByRecipeId` | `ctb-recipe-definition` | `recipeId`; full header, portion count/size/unit, source pricing, profit and settings |
| `RecipeBook/GetRecipeDetailByRecipeId` | `ctb-recipe-direct-stocks` | `recipeId`; direct stock lines, signed quantities/costs, pack sizes and units |
| `RecipeBook/GetIngredientFromExistingRecipesByRecipeId` | `ctb-recipe-usages` | `recipeId`; explicit child recipe, usage, converted usage, original yield/unit and source contribution cost |
| `RecipeFolder/GetTreeItemsUnderRecipeFolder` | `ctb-recipe-folder-tree` | `recipeFolderId` plus captured default filters; traverse every discovered folder, including empty ones |

Verified read-only login and representative endpoint access on 2026-10-23. Three
HARs provide 19 complete captures across 18 distinct recipe IDs. Real fixtures
retain signed deductions, substitutions, unit conversions, multiple portions and
nested sub-recipes. The expanded folder response calls its root "Recipes"; the
parent's child node supplies its actual name. Placeholder `recipe;loadingindicator`
entries are navigation state, not recipes.

Raw source refs contain a generated capture id plus HTTP status. A recipe is
canonicalized only after all three successful responses from the same capture are
stored and validated. All responses, including HTTP failures, land raw before
schema validation. An incomplete capture never clears old data. A complete new
snapshot replaces all direct lines/usages together, retiring absent lines by
supersession of the owning aggregate. Catalog replacement likewise requires a
complete folder traversal. Recipe IDs, never names, determine identity.

`CTB_RECIPES_DELAY_MILLIS` defaults to 250; limits default to 5000 recipes and 1000
folders. Exceeding a limit is an explicit failure, never a truncated success.
`CTB_RECIPES_REPLAY=true` replays only complete capture groups, preserving original
raw fetch times. Old flattened backfill payloads cannot be reconstructed into
explicit usage relationships and remain the legacy fallback.

Resolved complete definitions provide current recipe costs/ingredients where
available. CTB source prices and GP stay separate from POS observations. Recursive
cost estimates preserve signs, require child yield/unit agreement and a positive
portion count, and qualify missing children, cycles, stale captures or discrepancies.
The absolute currency comparison tolerance is configurable, default 0.01, for
reported component rounding; it is not an entity-matching tolerance. Freshness is
36 hours by default. Neither stale values nor unknown fields are silently zeroed.

The original HARs had empty optional sections. The later 670-recipe survey establishes
populated method text and selected dietary requirements. The complete refresh now collects
equipment, nutrition, dietary/allergens, ingredient methods and the six observed recipe-fact
types independently, with their own capture timestamps and evidence. Populated equipment
and ingredient-method schemas remain unverified and are retained raw with an explicit
unsupported-state failure. Zero nutrition and unchecked allergens do not establish suitability;
no dietary suitability is inferred from names or unchecked fields.

Composition/catalog reads return HTTP 204 until a complete snapshot exists. The typed
frontend normalizes this optional response to null; it does not treat absence as an
empty recipe or a malformed server response.

### Source evidence guards (27 October 2026)

Development changes only: no source reports/settings, production records or recovery jobs are changed.

Lightspeed sale-item ingestion and recovery preview reject CSV headers under `Saleline Payments`
or `Payment Data`, and `Product Salelines Product ID`, with `UNSAFE_REPORT_GRAIN`. The original
webhook is persisted first; a failed processing stage remains visible in ingestion health. The raw
CSV parser can still inspect historical evidence, but inspection does not authorize canonicalization.
Even Sale Number alone multiplied all four merchandise measures while keeping IDs unique (13/13).
A report containing these fields needs source review before deployment; removing duplicate rows or
dividing by payment counts is not a correction contract. Missing sale number stays unknown. Receipt-number lookup/costing cannot associate those new lines
until a separately verified sale identifier is available; no ID-prefix reconstruction is introduced.

CTB sale-item pages retain their original raw response and a separate `ctb-sale-items-request`
JSON observation with endpoint, date parameters, searchType, offset, limit, raw response ID and
advertised/returned counts. Existing `ctb-revenue` / `sale-items:<day>` provenance is unchanged.
The connector keeps its verified date-only / searchType=-1 request; it does not switch to browser
searchType=1. It captures all complete pages before validating product identity. Short/empty pages,
changing or invalid totals and repeated observations reject complete-day publication. Blank codes
remain unresolved even when `parentStockCode` is present. Legacy replay must not group pages merely
by adjacent timestamps or day: explicit report membership and completeness are required.
For explicitly selected complete retained reports, see the permission-gated
[CTB detail recovery preview/apply procedure](../operations/ctb-product-detail-recovery.md).

The invoice parser retains source `LineUnitCost`, `LineTotal`, `LineTax`, `LineDiscount`,
`LineTaxFlag`, `InvoiceFreightExTax`, `InvoiceTaxFlag`, `DocumentType` and outlet context without
rounding or calculating replacements. These contextual fields remain in immutable raw evidence;
this change adds no canonical columns or migration. Nonzero discounts and line amount residuals
above two cents produce `INVOICE_AMOUNT_BASIS_UNVERIFIED`. That flag is not a claim of source error:
amount-vs-percentage settings, pre-discount bases and WET/rounding remain unresolved. Original
canonical source amounts stay unchanged and purchase summaries explicitly qualify that basis.
Open holds prevent automatic PDF-gap inserts and CSV-driven PDF-line pruning; a later observation
does not silently clear an earlier hold. Credits retain supplied signs, never an inferred flip.
Invoice replacement/deletion semantics and individual PDF/source discrepancies remain unresolved.
Invoice revisions now accept unambiguous corrections/additions when the net CSV line change
reconciles with the source header change. Unchanged lines match first; corrections need a unique
stock-code/product-name pair. Both header observations are required, omitted lines remain, and
source amounts are never changed to force a balance. Half-cent rounding per changed before/after
amount and both headers is capped at five cents for the whole invoice. This handles the observed
one-cent adjustment and zero-quantity/zero-value delivery-fee addition without asserting complete
snapshot semantics or changing discount interpretation. Independent amount-basis qualifications
remain visible. Unknown or unreconciled revisions are held individually while unrelated invoices
continue; a real hold still leaves the run PARTIAL and retains the SFTP file for review/retry.

Read-only source validation on 13 November 2026 used the retained 40-invoice, 175-line CSV with
the actual Java parser/importer in isolated PostgreSQL 16. The predecessor was reconstructed from
the two held canonical versions (one-cent adjustment and absent zero-value fee); all 175 source
lines parsed and imported, both revisions succeeded and repeat import created no line versions.
This validates the observed delivery, not every CTB export or upstream source completeness.
No production replay or configuration change is part of this implementation.

## Lightspeed ongoing sale-line metadata qualification

The Lightspeed sale-items writer preserves existing receipt number and sale-closed staff name
when a later safe report omits or blanks those fields. Other incoming facts still update normally.
Deliveries missing either observation are marked PARTIAL with the durable
`SALE_ITEM_METADATA_UNOBSERVED` qualification; successful financial processing remains a SUCCESS
canonicalization stage. New unknown metadata remains null. See
[matching and identity](matching-and-identity.md#lightspeed-ongoing-feed-receiptstaff-metadata-27-october-2026).
Connector health reports a successful canonicalization separately from these coverage notes and
unresolved historical processing incidents. The recorded PARTIAL outcome remains in the run ledger.
Receipt scope records link to their parent import and are not independent connectors. See
[health evidence and bounded resolution](../operations/ingestion-health-evidence.md).
This backend behavior does not authorize activating a candidate report or changing delivery settings.

### Separate financial and receipt evidence (2 November 2026)

The safe sale-item financial report excludes payment-join fields. A separate four-column
mapping observation (line ID, receipt number, site, sale-closed date) and a manual Back Office
Sales Feed CSV import supply receipt-group evidence independently. Both have authenticated,
scoped upload surfaces; a token-gated mapping webhook adapter is implemented but not activated.
The transaction source path is manual authenticated export, not a proven automated connector.
See [operations and evidence](../operations/lightspeed-separated-feeds.md) for exact schemas,
real-sample hit rates, export discrepancy and activation gates.

## Lightspeed sale-closed headline totals (2 November 2026)

The corrected `/api/ingest/lightspeed` contract accepts the six-column site-96181 sale-closed-date
CSV, not the legacy reconciliation-date Look 9365 output. Raw envelopes and explicit processing
stages are retained; reported net/tax/gross are used directly, without applying adjustments again.
The independently reconciled seven-day sample, exact headers, single-venue limit and coordinated
report/deployment cutover are documented in [the headline-sales runbook](../operations/lightspeed-headline-sales.md).
No report/schedule, production fact, historical replay or source-priority rule is changed by this
implementation. Old daily reports will be rejected after deployment until the source is switched.

### Lightspeed sub-day sale timing

The scheduled financial report supplies `Sales Data Sale Closed Minute 10` as `HH:mm`.
Historical exports also use compact `HHmm` (including unpadded midnight `0`). The connector
retains it as `sale_closed_ten_minute_time` in canonical sale items and `resolved_sale_line`;
the sale-items API exposes `saleClosedTenMinuteTime`. Pair it with `tradingDate`, the observed
sale-closed date. This is a source-local ten-minute bucket, not an exact event timestamp or
an asserted UTC instant. Sales details labels the precision explicitly. Missing observations
preserve a previously observed bucket; existing rows without one remain unknown.

Real sample coverage: the 3 November 2026 06:05 Melbourne delivery contained 2,510/2,510
populated close buckets. The retained 1 December 2025 historical fixture has 657/657 lines
parsed with close buckets, covered by `LightspeedSaleItemCsvParserTest`. No source report or
schedule changes, automatic historical replay, or production data repair are part of this change.
Payment-created time remains date-only in the separate scheduled payment report; manual Sales
Feed transaction observations retain their source-local timestamp independently.

### CTB stocktakes and source-reported theoretical costs (3–4 November 2026)

Fresh login and stocktake endpoints succeeded: 30 headers and all three pages of
stocktake 40 (443 lines) parsed with the existing parser. The first deployed refresh
had not yet run. The user-triggered application **Run now** recovered 23 stocktakes /
8,575 count lines. At that audit, seven older stocktakes were held because each
advertised nine more occurrences than unique identities returned; normal pages
contained nine exact repetitions. See the [historical audit](../audits/ctb-stock-cogs-2026-11-03/README.md).

On 15 November, read-only inspection of the latest production capture confirmed
nine byte-identical repeated entries per affected stocktake, with no conflicting
copies. The owner approved accepting exact repetitions. Stocktake refresh now checks
page sizes and total delivered occurrences before deduplicating by parent-scoped
line identity and original entry bytes. Identical copies within or across pages
publish once, retaining the first copy's raw lineage. Conflicting copies, changing
totals, short pages and page-limit exhaustion still fail the affected stocktake.
This does not establish header/detail value agreement or remove previously observed
lines absent from a later response. Implementation does not deploy this policy or
replay held production observations automatically.

`Sale/SearchSaleItemsByDateRange` supplies `costPerUnit` and `totalFoodCost` beside
sold quantities. The complete seven-day real sample has 1,034/1,034 rows parsed and
matched to retained date/code/quantity/gross/tax observations. Zero cost frequently
coincides with `recipeName=None`; it cannot establish zero consumption cost. The new
report uses only supported source cost estimates, with partial subtotals and coverage;
it does not replace missing costs with current recipes. Historical cost effectiveness,
yields and complete capture remain unverified. The variance endpoint
failed with the parameters sent then; it works with stocktake dates (see above). See the [audit](../audits/ctb-stock-cogs-2026-11-03/README.md).

## Sales/payment comparison safeguards (12 November 2026)

The existing merchandise and receipt-mapping webhook contracts remain separate; no new endpoint is required. Payment deliveries reject duplicate CSV headers and repeated canonical payment keys before publication. Row-local missing identities, dates or amounts and invalid values are quarantined while valid rows proceed, with unresolved import qualifications retained. For source/report configuration, presentation precision, validation failures and historical-repair limits, see [sales/payment comparison](../operations/sales-payment-comparison.md). These implementation changes do not activate source schedules or repair production history.

## CTB unlinked sale-item observations (8 December 2026)

`Sale/SearchDistinctSaleItemsForLinkingWithRecipes` mixes positive durable link
identities with negative unlinked observation IDs (`recipeId=-1`, inactive). The
latter vary by stock code across captures: count them when validating pagination,
but retain them as raw evidence and stock-code product mappings rather than new
canonical recipe links. Unexpected negative-ID shapes still fail closed. The
[decision and measured fixture](../decisions/2026-12-08-ctb-unlinked-observations.md)
record the boundary; prior canonical rows and missing-link qualifications remain.
