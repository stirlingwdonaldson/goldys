import "server-only";
import { currentUserSchema } from "./auth-schema";
import { parseSetCookie, type CookieJar } from "./cookies";
import { ApiError, isAbortError } from "./errors";
import { askThreadSchema, readSseEvents } from "./ask-schema";
import { openTableStateSchema, readOpenTableSse } from "./opentable";
import { laneFor, sharedBackendLimiter } from "./limit";
import { readApiResponse, type JsonResponseOptions, type VoidResponseOptions } from "./response";
import type {
  Api,
  AskThreadSummary,
  PaymentImportQualification,
  PaymentMix,
  PlatformFigureComparison,
  CurrentUser,
  DataCompleteness,
  DataPage,
  DeletedSaleDay,
  DeletedSaleRow,
  ForecastAccuracy,
  ForecastComparison,
  ForecastMetric,
  ForecastRun,
  InventoryLineBreakdown,
  InventorySummary,
  InvoiceDetail,
  InvoiceDocument,
  InvoiceIngestFlag,
  InvoiceSummary,
  LabourPercent,
  LabourSummary,
  StaffShifts,
  RecipeComposition,
  RecipeCosting,
  RecipeDetails,
  StocktakeLines,
  StocktakeList,
  ActualCogs,
  StockVariance,
  WastagePage,
  LoginInput,
  PaymentRow,
  RecordFilter,
  RecordSort,
  ReservationSummary,
  AspectSentimentSummary,
  CoversMetric,
  RatingBucket,
  ReviewOverview,
  ReviewView,
  SaleItemMix,
  SaleItemRow,
  StockCoverForecast,
  TopSellersResult,
  WeeklyReport,
  WeeklyReportWorkbook,
  WeeklyReportDownload,
  WeeklyTarget,
  ConnectorFailurePage,
  ConnectorRunHistory,
  ConnectorStatus,
  IngestionRunEvidence,
  ManagedUser,
  OverrideResult,
  RecomputeStatus,
  ReconciliationAuditEntry,
  ReconciliationException,
  ReconciliationRecord,
  ResolutionRule,
  VenueSettings,
} from "./types";

const SESSION_COOKIE = "JSESSIONID";
const CSRF_COOKIE = "XSRF-TOKEN";
export const BACKEND_TIMEOUT_MS = 60_000;
const OPENTABLE_SESSION = "/api/connectors/opentable/session";
const NULL_BODY_STATUSES = new Set([204, 205, 304]);

async function buffered(response: Response): Promise<Response> {
  const body = NULL_BODY_STATUSES.has(response.status) ? null : await response.arrayBuffer();
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

export function createLiveApi(jar: CookieJar, origin: string): Api {
  async function send(path: string, init: RequestInit = {}, cookieHeader = jar.header(), stream = false): Promise<Response> {
    const headers = new Headers(init.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");
    if (cookieHeader) headers.set("Cookie", cookieHeader);
    try {
      return await sharedBackendLimiter(laneFor(path))(async () => {
        const timeout = new AbortController();
        const timer = setTimeout(() => timeout.abort(new DOMException("Backend request timed out", "TimeoutError")), BACKEND_TIMEOUT_MS);
        const signal = init.signal ? AbortSignal.any([init.signal, timeout.signal]) : timeout.signal;
        try {
          const response = await fetch(new URL(path, origin), { ...init, headers, signal, cache: "no-store", redirect: "manual" });
          return stream ? response : buffered(response);
        } finally {
          clearTimeout(timer);
        }
      });
    } catch (cause) {
      if (isAbortError(cause)) throw cause;
      throw new ApiError("NETWORK_ERROR", "Could not reach the Goldy's API. Try again shortly.", undefined, undefined,
        { kind: "network", cause });
    }
  }

  function relayCookies(response: Response): void {
    for (const header of response.headers.getSetCookie()) {
      const cookie = parseSetCookie(header);
      if (cookie) jar.set(cookie);
    }
  }

  async function read<T>(response: Response, options: JsonResponseOptions<T>): Promise<T>;
  async function read(response: Response, options: VoidResponseOptions): Promise<void>;
  async function read(response: Response, options: JsonResponseOptions<unknown> | VoidResponseOptions) {
    return readApiResponse(response, options);
  }

  async function csrfToken(): Promise<string | undefined> {
    const stored = jar.get(CSRF_COOKIE);
    if (stored) return stored;
    const response = await send("/api/me");
    await response.body?.cancel();
    return response.headers.getSetCookie().map(parseSetCookie).find(cookie => cookie?.name === CSRF_COOKIE)?.value;
  }

  async function getJson<T>(path: string, params: Record<string, string>): Promise<T> {
    const query = new URLSearchParams(params).toString();
    return await read(await send(query ? `${path}?${query}` : path), {}) as T;
  }

  function recordQuery(filter: RecordFilter, page: number, size: number, sort?: RecordSort): Record<string, string> {
    return {
      from: filter.from,
      to: filter.to,
      page: String(page),
      size: String(size),
      ...(filter.saleNumber ? { saleNumber: filter.saleNumber } : {}),
      ...(filter.paymentType ? { paymentType: filter.paymentType } : {}),
      ...(filter.category ? { category: filter.category } : {}),
      ...(sort ? { sort: sort.field, direction: sort.direction } : {}),
    };
  }

  async function postJson<T>(path: string, body: unknown, method: "POST" | "PUT" = "POST"): Promise<T> {
    const token = await csrfToken();
    const cookieHeader = [jar.header(), token && !jar.get(CSRF_COOKIE) ? `${CSRF_COOKIE}=${token}` : ""]
      .filter(Boolean).join("; ");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["X-XSRF-TOKEN"] = token;
    const response = await send(path, { method, headers, body: JSON.stringify(body) }, cookieHeader);
    return await read(response, {}) as T;
  }

  async function writeJson(path: string, body: unknown, method: "POST" | "PUT" | "PATCH" | "DELETE"): Promise<Response> {
    const token = await csrfToken();
    const cookieHeader = [jar.header(), token && !jar.get(CSRF_COOKIE) ? `${CSRF_COOKIE}=${token}` : ""]
      .filter(Boolean).join("; ");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["X-XSRF-TOKEN"] = token;
    return send(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, cookieHeader);
  }

  return {
    getWeeklyReport: (from, weeks) =>
      getJson<WeeklyReport>("/api/reports/weekly", { from, weeks: String(weeks) }),

    async createWeeklyReportWorkbook(from, weeks) {
      const draft = await postJson<{ id: string }>("/api/reports/weekly/drafts", { from, weeks });
      return getJson<WeeklyReportWorkbook>(`/api/reports/weekly/drafts/${encodeURIComponent(draft.id)}/workbook`, {});
    },

    downloadWeeklyReport: (from, weeks) =>
      getJson<WeeklyReportDownload>("/api/reports/weekly/workbook", { from, weeks: String(weeks) }),

    getLabourSummary: (from, to) => getJson<LabourSummary>("/api/labour/summary", { from, to }),

    getLabourPercent: (from, to) => getJson<LabourPercent>("/api/labour/percent", { from, to }),

    getStaffShifts: (from, to) => getJson<StaffShifts>("/api/labour/shifts", { from, to }),

    getDataCompleteness: (from, to) => getJson<DataCompleteness>("/api/data-completeness", { from, to }),

    getTopItemStockCover: horizonDays =>
      getJson<StockCoverForecast>("/api/stock-cover/top-items", { horizonDays: String(horizonDays) }),

    async getReservationSummary(date) {
      const response = await send(`/api/reservations/summary?${new URLSearchParams({ date })}`);
      if (response.status === 204) return null;
      return await read(response, {}) as ReservationSummary;
    },

    getReservationDays: (from, to) => getJson<ReservationSummary[]>("/api/reservations/daily", { from, to }),

    getReservationCovers: (from, to) => getJson<CoversMetric[]>("/api/reservations/covers", { from, to }),

    getReviewOverview: (from, to) => getJson<ReviewOverview>("/api/reviews/overview", { from, to }),

    getReviewRatings: (from, to) => getJson<RatingBucket[]>("/api/reviews/ratings", { from, to }),

    getReviewAspects: (from, to) => getJson<AspectSentimentSummary[]>("/api/reviews/aspects", { from, to }),

    listReviews: filter => getJson<ReviewView[]>("/api/reviews", {
      from: filter.from,
      to: filter.to,
      ...(filter.sentiment ? { sentiment: filter.sentiment } : {}),
    }),

    getWeeklyTargets: week => getJson<WeeklyTarget[]>("/api/reports/weekly/targets", { week }),

    saveWeeklyTargets: edit => postJson<WeeklyTarget[]>("/api/reports/weekly/targets", edit, "PUT"),

    listForecastRuns: () => getJson<ForecastRun[]>("/api/forecasting/runs", {}),

    createForecastRun: input => postJson<ForecastRun>("/api/forecasting/runs", input),

    getForecastRun: id => getJson<ForecastRun>(`/api/forecasting/runs/${encodeURIComponent(id)}`, {}),

    getForecastComparison: id => getJson<ForecastComparison>(`/api/forecasting/runs/${encodeURIComponent(id)}/comparison`, {}),

    listForecastMetrics: () => getJson<ForecastMetric[]>("/api/forecasting/metrics", {}),

    getForecastAccuracy: () => getJson<ForecastAccuracy>("/api/forecasting/accuracy", {}),

    getTopSellers: (from, to, limit) =>
      getJson<TopSellersResult>("/api/dashboard/top-sellers", { from, to, limit: String(limit) }),

    getSaleItemMix: (from, to) => getJson<SaleItemMix[]>("/api/sale-items/mix", { from, to }),

    getDeletedSaleTotals: (from, to) => getJson<DeletedSaleDay[]>("/api/deleted-sales/totals", { from, to }),

    listSaleItems: (filter, page, size, sort) =>
      getJson<DataPage<SaleItemRow>>("/api/sale-items", recordQuery(filter, page, size, sort)),

    listPayments: (filter, page, size, sort) =>
      getJson<DataPage<PaymentRow>>("/api/payments", recordQuery(filter, page, size, sort)),

    listDeletedSales: (filter, page, size, sort) =>
      getJson<DataPage<DeletedSaleRow>>("/api/deleted-sales", recordQuery(filter, page, size, sort)),

    getPaymentMix: (from, to) => getJson<PaymentMix[]>("/api/payments/mix", { from, to }),

    getPaymentImportQualification: (from, to) => getJson<PaymentImportQualification>("/api/payments/qualification", { from, to }),

    getPlatformFigures: (from, to) => getJson<PlatformFigureComparison[]>("/api/platform-figures/comparison", { from, to }),

    getInventorySummary: (from, to) => getJson<InventorySummary>("/api/inventory/summary", { from, to }),

    getInventoryLines: (from, to) => getJson<InventoryLineBreakdown>("/api/inventory/lines", { from, to }),

    getWastage: (from, to) => getJson<WastagePage>("/api/inventory/wastage", { from, to }),

    getStocktakes: (from, to) => getJson<StocktakeList>("/api/inventory/stocktakes", { from, to }),
    getActualCogs: (from, to) => getJson<ActualCogs>("/api/inventory/cogs", { from, to }),
    getStockVariance: (from, to) => getJson<StockVariance>("/api/inventory/variance", { from, to }),

    getStocktakeLines: stocktakeId =>
      getJson<StocktakeLines>(`/api/inventory/stocktakes/${encodeURIComponent(String(stocktakeId))}/lines`, {}),

    listInvoices: (filter, page, size) => getJson<DataPage<InvoiceSummary>>("/api/invoices", {
      page: String(page),
      size: String(size),
      ...(filter.supplier ? { supplier: filter.supplier } : {}),
      ...(filter.from ? { from: filter.from } : {}),
      ...(filter.to ? { to: filter.to } : {}),
    }),

    getInvoice: invoiceNumber => getJson<InvoiceDetail>(`/api/invoices/${encodeURIComponent(invoiceNumber)}`, {}),

    getInvoiceById: invoiceId => getJson<InvoiceDetail>(`/api/invoices/by-id/${encodeURIComponent(invoiceId)}`, {}),

    listInvoiceFlags: () => getJson<InvoiceIngestFlag[]>("/api/inventory/flags", {}),

    getInvoiceDocuments: invoiceId =>
      getJson<InvoiceDocument[]>(`/api/invoices/by-id/${encodeURIComponent(invoiceId)}/documents`, {}),

    async getInvoiceDocumentPdf(invoiceId, documentId, disposition, signal) {
      const path = `/api/invoices/by-id/${encodeURIComponent(invoiceId)}/documents/${encodeURIComponent(documentId)}/pdf`;
      const response = await send(`${path}?${new URLSearchParams({ disposition })}`,
        { headers: { Accept: "application/pdf, application/json" }, signal }, jar.header(), true);
      const contentType = response.headers.get("Content-Type");
      if (!response.ok || !response.body || !contentType?.toLowerCase().startsWith("application/pdf")) {
        await read(response, { responseType: "void" });
        throw new ApiError("UNEXPECTED_CONTENT_TYPE", "The server did not return a PDF.",
          response.headers.get("X-Correlation-ID") ?? undefined, undefined, { status: response.status, kind: "protocol" });
      }
      return {
        body: response.body,
        contentType,
        contentDisposition: response.headers.get("Content-Disposition"),
        contentLength: response.headers.get("Content-Length"),
      };
    },

    getRecipes: () => getJson<RecipeCosting[]>("/api/recipes", {}),

    async getRecipeComposition(recipeId) {
      const response = await send(`/api/recipes/${encodeURIComponent(String(recipeId))}/composition`);
      if (response.status === 204) return null;
      return await read(response, {}) as RecipeComposition;
    },

    async getRecipeDetails(recipeId) {
      const response = await send(`/api/recipes/${encodeURIComponent(String(recipeId))}/details`);
      if (response.status === 204) return null;
      return await read(response, {}) as RecipeDetails;
    },

    listConnectorStatuses: () => getJson<ConnectorStatus[]>("/api/connectors", {}),

    listConnectorFailures: page => getJson<ConnectorFailurePage>("/api/connectors/failures", { page: String(page) }),

    runConnector: source => postJson<ConnectorStatus>(`/api/connectors/${encodeURIComponent(source)}/run`, {}),

    getConnectorRunHistory: days => getJson<ConnectorRunHistory>("/api/connectors/runs/history", { days: String(days) }),

    getIngestionRun: runId => getJson<IngestionRunEvidence>(`/api/connectors/runs/${encodeURIComponent(runId)}`, {}),

    async retryInvoiceFiles() {
      await read(await writeJson("/api/connectors/CTB/sftp/run", {}, "POST"), { responseType: "void" });
    },

    async getOpenTableSession() {
      return await read(await send(OPENTABLE_SESSION), { schema: openTableStateSchema });
    },

    async startOpenTableSession(mode) {
      return await read(await writeJson(OPENTABLE_SESSION, { mode }, "POST"), { schema: openTableStateSchema });
    },

    async sendOpenTableInput(input) {
      const response = await writeJson(`${OPENTABLE_SESSION}/input`, input, "POST");
      if (response.status === 409) return;
      await read(response, { responseType: "void" });
    },

    async endOpenTableSession(signOut) {
      await read(await writeJson(`${OPENTABLE_SESSION}${signOut ? "?logout=true" : ""}`, undefined, "DELETE"), { responseType: "void" });
    },

    async watchOpenTableSession(signal) {
      const headers = new Headers({ Accept: "text/event-stream, application/json" });
      const cookieHeader = jar.header();
      if (cookieHeader) headers.set("Cookie", cookieHeader);
      let response: Response;
      try {
        response = await fetch(new URL(`${OPENTABLE_SESSION}/stream`, origin), { headers, signal, cache: "no-store", redirect: "manual" });
      } catch (cause) {
        if (isAbortError(cause)) throw cause;
        throw new ApiError("NETWORK_ERROR", "Could not reach the Goldy's API. Try again shortly.", undefined, undefined, { kind: "network", cause });
      }
      const eventStream = response.headers.get("Content-Type")?.toLowerCase().startsWith("text/event-stream");
      if (!response.ok || !eventStream || !response.body) {
        await read(response, { responseType: "void" });
        throw new ApiError("UNEXPECTED_CONTENT_TYPE", "The server did not return a session stream.",
          response.headers.get("X-Correlation-ID") ?? undefined, undefined, { status: response.status, kind: "protocol" });
      }
      return readOpenTableSse(response.body);
    },

    listReconciliationExceptions: (page, size) =>
      getJson<DataPage<ReconciliationException>>("/api/reconciliation/exceptions", { page: String(page), size: String(size) }),

    listProductExceptions: (page, size) =>
      getJson<DataPage<ReconciliationException>>("/api/reconciliation/products/exceptions", { page: String(page), size: String(size) }),

    getReconciliationRecord: date => getJson<ReconciliationRecord>(`/api/reconciliation/records/${encodeURIComponent(date)}`, {}),

    getProductRecord: (date, product) =>
      getJson<ReconciliationRecord>(`/api/reconciliation/products/${encodeURIComponent(date)}/${encodeURIComponent(product)}`, {}),

    saveOverride: ({ recordId, source, reason, global }) =>
      postJson<OverrideResult>(`/api/reconciliation/records/${encodeURIComponent(recordId)}/override`, { source, reason, global }),

    saveProductOverride: ({ date, product, source, reason, global }) =>
      postJson<OverrideResult>(`/api/reconciliation/products/${encodeURIComponent(date)}/${encodeURIComponent(product)}/override`, { source, reason, global }),

    listResolutionRules: () => getJson<ResolutionRule[]>("/api/reconciliation/rules", {}),

    getRecomputeStatus: () => getJson<RecomputeStatus>("/api/reconciliation/recompute/status", {}),

    listReconciliationAudit: (page, size) =>
      getJson<DataPage<ReconciliationAuditEntry>>("/api/reconciliation/audit", { page: String(page), size: String(size) }),

    async currentUser(): Promise<CurrentUser | null> {
      try {
        return await read(await send("/api/me"), { schema: currentUserSchema });
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.code === "AUTH_REQUIRED")) return null;
        throw error;
      }
    },

    async login(input: LoginInput): Promise<CurrentUser> {
      const response = await send("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ email: input.email, password: input.password }).toString(),
      });
      const user = await read(response, { schema: currentUserSchema });
      relayCookies(response);
      return user;
    },

    async logout(): Promise<void> {
      try {
        const token = await csrfToken();
        const cookieHeader = [jar.header(), token && !jar.get(CSRF_COOKIE) ? `${CSRF_COOKIE}=${token}` : ""]
          .filter(Boolean).join("; ");
        const response = await send("/api/auth/logout", {
          method: "POST",
          headers: token ? { "X-XSRF-TOKEN": token } : undefined,
        }, cookieHeader);
        relayCookies(response);
        await read(response, { responseType: "void" });
      } finally {
        jar.delete(SESSION_COOKIE);
      }
    },

    async changePassword(input) {
      const response = await writeJson("/api/auth/change-password", input, "POST");
      await read(response, { responseType: "void" });
      relayCookies(response);
    },

    getVenueSettings: () => getJson<VenueSettings>("/api/venue-settings", {}),

    saveVenueSettings: settings => postJson<VenueSettings>("/api/venue-settings", settings, "PUT"),

    listUsers: () => getJson<ManagedUser[]>("/api/users", {}),

    createUser: input => postJson<ManagedUser>("/api/users", input),

    async updateUser(id, input) {
      return await read(await writeJson(`/api/users/${encodeURIComponent(id)}`, input, "PATCH"), {}) as ManagedUser;
    },

    async resetUserPassword(id, password) {
      await read(await writeJson(`/api/users/${encodeURIComponent(id)}/password-reset`, { password }, "POST"), { responseType: "void" });
    },

    async askGoldys(input, signal) {
      const token = await csrfToken();
      const headers = new Headers({ "Content-Type": "application/json", Accept: "text/event-stream, application/json" });
      if (token) headers.set("X-XSRF-TOKEN", token);
      const cookieHeader = [jar.header(), token && !jar.get(CSRF_COOKIE) ? `${CSRF_COOKIE}=${token}` : ""].filter(Boolean).join("; ");
      if (cookieHeader) headers.set("Cookie", cookieHeader);
      let response: Response;
      try {
        response = await fetch(new URL("/api/conversational/chat", origin), {
          method: "POST", headers, body: JSON.stringify(input), signal, cache: "no-store", redirect: "manual",
        });
      } catch (cause) {
        if (isAbortError(cause)) throw cause;
        throw new ApiError("NETWORK_ERROR", "Could not reach the Goldy's API. Try again shortly.", undefined, undefined, { kind: "network", cause });
      }
      const eventStream = response.headers.get("Content-Type")?.toLowerCase().startsWith("text/event-stream");
      if (!response.ok || !eventStream || !response.body) {
        await read(response, { responseType: "void" });
        throw new ApiError("UNEXPECTED_CONTENT_TYPE", "The server did not return an answer stream.",
          response.headers.get("X-Correlation-ID") ?? undefined, undefined, { status: response.status, kind: "protocol" });
      }
      return readSseEvents(response.body);
    },

    listAskThreads: () => getJson<AskThreadSummary[]>("/api/conversational/threads", {}),

    async getAskThread(id) {
      return await read(await send(`/api/conversational/threads/${encodeURIComponent(id)}`), { schema: askThreadSchema });
    },
  };
}
