import "server-only";
import { addDays, venueToday } from "@/lib/url-state/period";
import { demoGaps, demoNetSales } from "./demo-reporting";
import { createDemoOpenTableApi } from "./demo-opentable";
import { demoIngestionRun, demoRunHistory } from "./demo-runs";
import { ApiError } from "./errors";
import type {
  ConnectorFailureEvidence,
  ConnectorStatus,
  DataApi,
  DataPage,
  ReconciliationAuditEntry,
  ReconciliationException,
  ReconciliationRecord,
  RecomputeStatus,
  ResolutionRule,
  SourceValue,
} from "./types";

interface Decision { source: string; reason: string | null; by: string; at: string }

const store = ((globalThis as { goldysDemoDecisions?: { decisions: Map<string, Decision>; audit: ReconciliationAuditEntry[]; globalRules: Map<string, ResolutionRule> } })
  .goldysDemoDecisions ??= { decisions: new Map(), audit: [], globalRules: new Map() });
const decisions = store.decisions;

const RUN_SECONDS = 20;

const fetching = ((globalThis as { goldysDemoFetching?: Map<string, number> }).goldysDemoFetching ??= new Map());

function withFetching(statuses: ConnectorStatus[]): ConnectorStatus[] {
  const now = Date.now();
  return statuses.map(connector => connector.runnable && (fetching.get(connector.source) ?? 0) > now ? { ...connector, status: "running" } : connector);
}

const at = (date: string, time: string) => `${date}T${time}Z`;

function grossOf(net: number): string {
  return (net * 1.1).toFixed(2);
}

export function demoConnectorStatuses(today = venueToday()): ConnectorStatus[] {
  const lastNight = addDays(today, -1);
  return [
    { source: "LIGHTSPEED", connectorName: "lightspeed-sale-items", lastRunAt: at(lastNight, "19:00:00"), status: "success", failureCount: 0, runnable: false },
    { source: "LIGHTSPEED", connectorName: "lightspeed-payments", lastRunAt: at(lastNight, "19:02:00"), status: "success", failureCount: 0, runnable: false },
    { source: "TANDA", connectorName: "tanda-api", lastRunAt: at(lastNight, "19:30:00"), status: "failed", failureCount: 2, runnable: true,
      failure: { type: "CONNECTOR_AUTH_FAILED", message: "Tanda refused the API token (401 Unauthorized).", at: at(lastNight, "19:30:04"), failureClass: "RECOVERABLE",
        stackTrace: "com.goldys.connectors.tanda.TandaClientException: 401 Unauthorized\n\tat com.goldys.connectors.tanda.TandaClient.get(TandaClient.java:88)\n\tat com.goldys.connectors.tanda.TandaConnector.fetch(TandaConnector.java:41)" },
      evidence: { runId: "demo-tanda-latest", recordedStatus: "FAILED", qualifications: [], unresolvedRuns: 2, oldestUnresolvedRunId: "demo-tanda-earlier", oldestFailureAt: at(addDays(today, -2), "19:30:04"), heldDeliveries: [] } },
    { source: "CTB", connectorName: "ctb-revenue", lastRunAt: at(lastNight, "20:00:00"), status: "success", failureCount: 0, runnable: true },
    { source: "CTB", connectorName: "ctb-invoices", lastRunAt: at(lastNight, "20:05:00"), status: "partial", failureCount: 1, runnable: true,
      failure: { type: "INVOICE_IDENTITY_WITHHELD", message: "1 invoice held until its supplier is confirmed. Other invoices processed.", at: at(lastNight, "20:05:09"), failureClass: "NEEDS_REVIEW" },
      evidence: { runId: "demo-ctb-invoices", recordedStatus: "PARTIAL", qualifications: [], unresolvedRuns: 1, oldestUnresolvedRunId: "demo-ctb-invoices", oldestFailureAt: at(lastNight, "20:05:09"),
        heldDeliveries: [{ runId: "demo-ctb-invoices", reason: { type: "INVOICE_IDENTITY_WITHHELD", message: "Supplier on the PDF doesn't match the export.", at: at(lastNight, "20:05:09") } }] } },
    { source: "OPENTABLE", connectorName: "opentable-reservations", lastRunAt: at(addDays(today, -3), "18:45:00"), status: "success", failureCount: 0, runnable: false },
    { source: "OPENTABLE", connectorName: "opentable-reviews", lastRunAt: at(lastNight, "18:46:00"), status: "no_new_data", failureCount: 0, runnable: false },
  ];
}

export function demoConnectorFailures(today = venueToday()): ConnectorFailureEvidence[] {
  const lastNight = addDays(today, -1);
  const missingSales = demoGaps(today).salesMissing[0];
  return [
    { runId: "demo-tanda-latest", source: "TANDA", connectorName: "tanda-api", status: "FAILED", startedAt: at(lastNight, "19:30:00"), completedAt: at(lastNight, "19:30:04"),
      failureType: "CONNECTOR_AUTH_FAILED", failureAt: at(lastNight, "19:30:04"), failureCount: 1, failureScopes: [], failureScopeCount: 0 },
    { runId: "demo-ctb-invoices", source: "CTB", connectorName: "ctb-invoices", status: "PARTIAL", startedAt: at(lastNight, "20:05:00"), completedAt: at(lastNight, "20:05:09"),
      failureType: "INVOICE_IDENTITY_WITHHELD", failureAt: at(lastNight, "20:05:09"), failureCount: 1,
      failureScopes: [{ scope: "invoice:INV-20418", failureType: "INVOICE_IDENTITY_WITHHELD", retainedRawIds: ["00000000-0000-0000-0000-000000000003"] }], failureScopeCount: 1 },
    { runId: "demo-tanda-earlier", source: "TANDA", connectorName: "tanda-api", status: "FAILED", startedAt: at(addDays(today, -2), "19:30:00"), completedAt: at(addDays(today, -2), "19:30:04"),
      failureType: "CONNECTOR_AUTH_FAILED", failureAt: at(addDays(today, -2), "19:30:04"), failureCount: 1, failureScopes: [], failureScopeCount: 0 },
    { runId: "demo-lightspeed-gap", source: "LIGHTSPEED", connectorName: "lightspeed-sale-items", status: "FAILED", startedAt: at(missingSales, "19:00:00"), completedAt: at(missingSales, "19:03:00"),
      failureType: "CONNECTOR_SCHEMA_MISMATCH", failureAt: at(missingSales, "19:03:00"), failureCount: 1,
      failureScopes: [{ scope: `sale-items:${missingSales}`, failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: ["00000000-0000-0000-0000-000000000001"] }], failureScopeCount: 1 },
  ];
}

function dailyExceptions(today: string): ReconciliationException[] {
  if (store.globalRules.has("daily_sales")) return [];
  return dailyExceptionsUnfiltered(today).filter(row => !decisions.has(`daily:${row.recordId}`));
}

function exception(recordId: string, field: string, sources: SourceValue[], status: "conflict" | "missing", date = recordId): ReconciliationException {
  return { id: `${date}:${field}`, recordId, entity: recordId, field, sources, status };
}

const PRODUCTS = [
  { product: "chicken parma", days: 3, lightspeed: "38 × $1102.00", ctb: "36 × $1044.00" },
  { product: "pint carlton draught", days: 5, lightspeed: "142 × $1491.00", ctb: "139 × $1459.50" },
  { product: "garlic bread", days: 9, lightspeed: "21 × $189.00", ctb: null },
];

function productExceptions(today: string): ReconciliationException[] {
  if (store.globalRules.has("product_sales")) return [];
  return PRODUCTS.map(row => {
    const date = addDays(today, -row.days);
    return exception(row.product, row.product,
      [{ source: "LIGHTSPEED", value: row.lightspeed }, { source: "CTB", value: row.ctb }], row.ctb ? "conflict" : "missing", date);
  }).filter(row => !decisions.has(`product:${row.id}`));
}

function pageOf<T>(items: T[], page: number, size: number): DataPage<T> {
  return { items: items.slice(page * size, (page + 1) * size), total: items.length, page, size };
}

function notFound(what: string): ApiError {
  return new ApiError("VALIDATION_FAILED", `No ${what}.`, undefined, undefined, { status: 404, kind: "http" });
}

function decide(key: string, entityType: string, fieldKey: string, source: string, reason: string | undefined) {
  const decision = { source, reason: reason?.trim() || null, by: "Demo Owner", at: new Date().toISOString() };
  decisions.set(key, decision);
  store.audit = [{ kind: "override", change: "set", entityType, fieldKey, source, reason: decision.reason, by: decision.by, at: decision.at }, ...store.audit];
}

function withDecision(record: ReconciliationRecord, key: string): ReconciliationRecord {
  const decision = decisions.get(key);
  if (!decision) return record;
  return { ...record, fields: record.fields.map(field => ({ ...field, overridden: true, authoritativeSource: decision.source,
    overrideReason: decision.reason, overrideActor: decision.by, overrideAt: decision.at })) };
}

const RULES: ResolutionRule[] = [
  { id: "rule-1", entityType: "daily_sales", fieldKey: "daily_sales", strategy: "priority", sourcePriority: ["LIGHTSPEED", "CTB"], agreementTolerance: 5, updatedAt: "2026-11-29T07:00:00Z", updatedBy: "Demo Owner" },
  { id: "rule-2", entityType: "product_sales", fieldKey: "*", strategy: "manual", updatedAt: "2026-11-27T05:00:00Z", updatedBy: "Demo Owner" },
];

function applyEverywhere(entityType: "daily_sales" | "product_sales", source: string) {
  const base = RULES.find(rule => rule.entityType === entityType)!;
  const updatedAt = new Date().toISOString();
  store.globalRules.set(entityType, { ...base, strategy: "priority", sourcePriority: [source, ...["LIGHTSPEED", "CTB"].filter(other => other !== source)],
    flagDifferences: false, updatedAt, updatedBy: "Demo Owner" });
  store.audit = [{ kind: "rule", change: "updated", entityType, fieldKey: base.fieldKey, source: null, reason: null, by: "Demo Owner", at: updatedAt }, ...store.audit];
}

function baseAudit(): ReconciliationAuditEntry[] {
  return [
    { kind: "override", change: "set", entityType: "daily_sales", fieldKey: "daily_sales", source: "CTB", reason: "Till count matched the bank deposit.", by: "Demo Owner", at: "2026-12-02T22:15:00Z" },
    { kind: "rule", change: "created", entityType: "daily_sales", fieldKey: "daily_sales", source: null, reason: null, by: "Demo Owner", at: "2026-11-29T07:00:00Z" },
    { kind: "rule", change: "created", entityType: "product_sales", fieldKey: "*", source: null, reason: null, by: "Demo Owner", at: "2026-11-27T05:00:00Z" },
  ];
}

export function createDemoDataApi(today = venueToday()): DataApi {
  return {
    ...createDemoOpenTableApi(),
    async listConnectorStatuses() {
      return withFetching(demoConnectorStatuses(today));
    },
    async listConnectorFailures(page) {
      return { items: page ? [] : demoConnectorFailures(today), hasMore: false };
    },
    async runConnector(source) {
      const connector = demoConnectorStatuses(today).find(candidate => candidate.source === source && candidate.runnable);
      if (!connector) throw new ApiError("VALIDATION_FAILED", `${source} can't be run by hand.`, undefined, undefined, { status: 400, kind: "http" });
      fetching.set(source, Date.now() + RUN_SECONDS * 1000);
      return { ...connector, status: "running" };
    },
    async getConnectorRunHistory(days) {
      return demoRunHistory(days, today);
    },
    async getIngestionRun(runId) {
      const run = demoIngestionRun(runId, today);
      if (!run) throw notFound(`run ${runId}`);
      return run;
    },
    async retryInvoiceFiles() {},
    async listReconciliationExceptions(page, size) {
      return pageOf(dailyExceptions(today), page, size);
    },
    async listProductExceptions(page, size) {
      return pageOf(productExceptions(today), page, size);
    },
    async getReconciliationRecord(date) {
      const row = dailyExceptionsUnfiltered(today).find(candidate => candidate.recordId === date);
      if (!row) throw notFound(`daily sales record for ${date}`);
      return withDecision({ id: date, entity: date, entityType: "daily_sales",
        fields: [{ name: "daily_sales", label: "Total sales incl. GST", sources: row.sources, overridden: false }] }, `daily:${date}`);
    },
    async getProductRecord(date, product) {
      const row = PRODUCTS.find(candidate => candidate.product === product && addDays(today, -candidate.days) === date);
      if (!row) throw notFound(`sales of ${product} on ${date}`);
      return withDecision({ id: product, entity: product, entityType: "product_sales",
        fields: [{ name: product, label: product, sources: [{ source: "LIGHTSPEED", value: row.lightspeed }, { source: "CTB", value: row.ctb }], overridden: false }] },
      `product:${date}:${product}`);
    },
    async saveOverride({ recordId, field, source, reason, global }) {
      if (global) applyEverywhere("daily_sales", source);
      decide(`daily:${recordId}`, "daily_sales", field, source, reason);
      return { ok: true, recordId, field };
    },
    async saveProductOverride({ date, product, source, reason, global }) {
      if (global) applyEverywhere("product_sales", source);
      decide(`product:${date}:${product}`, "product_sales", product, source, reason);
      return { ok: true, recordId: product, field: product };
    },
    async listResolutionRules() {
      return RULES.map(rule => store.globalRules.get(rule.entityType) ?? rule);
    },
    async getRecomputeStatus(): Promise<RecomputeStatus> {
      return { state: "complete", lastChangedAt: "2026-11-29T07:02:00Z" };
    },
    async listReconciliationAudit(page, size) {
      return pageOf([...store.audit, ...baseAudit()], page, size);
    },
  };
}

function dailyExceptionsUnfiltered(today: string): ReconciliationException[] {
  const gaps = demoGaps(today);
  return [
    ...gaps.salesConflict.map(date => {
      const net = demoNetSales(date, today) ?? 0;
      return exception(date, "daily_sales", [{ source: "LIGHTSPEED", value: grossOf(net) }, { source: "CTB", value: grossOf(net - 412) }], "conflict");
    }),
    ...gaps.salesMissing.map(date => exception(date, "daily_sales", [{ source: "LIGHTSPEED", value: null }, { source: "CTB", value: grossOf(6120) }], "missing")),
  ];
}
