import { createWeeklyReportArchiveDemo } from "./weekly-report-archive-demo";
import { demoActualObservationReport } from "@/lib/actual-observation-report";
import { dashboardSchema } from "./dashboard-schema";
import { validateVenueSettings } from "./venue-settings";
import { sourceIdentity } from "@/lib/sources";
import { SORT_FIELDS, sortRecords } from "@/lib/record-sort";
import type { RecordReadOptions } from "@/lib/record-sort";
import { createWorkspaceDemo } from "./workspace-demo";
import { demoWeeklyTargets, saveDemoWeeklyTargets } from "./weekly-report-demo";
import { demoRecipeComposition } from "./demo-recipe-composition";
import { demoStocktakeLines, demoStocktakes, demoWastage } from "./demo-stock-wastage";
import { demoStockCover } from "./demo-stock-cover";
import { demoWeeklyReport } from "./weekly-report-demo";
import { deriveExceptions } from "../reconciliation-logic";
import { ApiError } from "./errors";
import type { WidgetSpec } from "@/components/widgets/types";
import type {
  ActivityPoint,
  Api,
  VenueSettings,
  AssignmentRow,
  CategoryNode,
  CategorySuggestion,
  ClassificationRun,
  ClassificationRunKind,
  ConnectorStatus,
  ConversationMessage,
  ConversationThreadSummary,
  ConversationThreadView,
  CreateCategoryInput,
  CreateForecastInput,
  ManagedUser,
  DailySales,
  DataPage,
  DendrogramNode,
  EntityDescriptor,
  ForecastComparison,
  ForecastDayRow,
  ForecastDiagnostics,
  ForecastMetric,
  ForecastRun,
  GenericRow,
  RawRecordDetail,
  RawRecordFilter,
  RawRecordSummary,
  DashboardBootstrap,
  DashboardDocument,
  DashboardFilters,
  DashboardRevisionSummary,
  DashboardSharing,
  DashboardSummary,
  DashboardMetric,
  DashboardTemplate,
  LatestSales,
  DailyCovers,
  InventorySummary,
  InvoiceIngestFlag,
  InvoiceGraphNode,
  InvoiceSummary,
  InvoiceDetail,
  InvoiceFilter,
  LabourSummary,
  LineGraphNode,
  Provenance,
  MetricQuery,
  OverrideResult,
  ProductOverrideInput,
  ProductPoint,
  RecipeCosting,
  RecipeIngredient,
  RecomputeStatus,
  ReconciliationException,
  ReconciliationRecord,
  ReconciliationAuditEntry,
  RenderedWidget,
  ResolutionRule,
  RuleAuditEntry,
  SalesTrendPoint,
  SalesTrendResult,
  TopSellersResult,
  MetricCoverage,
  SupplierGraphNode,
  SaveDashboardInput,
  SaveOverrideInput,
  SaveResolutionRuleInput,
  SavedDashboardSummary,
  SavedWidget,
  TopSeller,
  UpdateCategoryInput,
  PaymentRow,
  DeletedSaleRow,
  SaleItemRow,
  PaymentMix,
  DeletedSaleDay,
  SaleItemMix,
  PaymentFilter,
  DeletedSaleFilter,
  SaleItemFilter,
  OpenTableInput,
  OpenTableSessionHandlers,
  OpenTableSessionState,
  OpenTableSyncMode,
  AspectSentimentSummary,
  RatingBucket,
  RatingTrendBucket,
  ReviewFilter,
  ReviewOverview,
  ReviewView,
  SentimentBucket,
  SourceSummary,
  QueryDataset,
  QueryField,
  QueryPlan,
  QueryRelationship,
  QueryResult,
  SavedQueryDetail,
  SavedQueryRevision,
  SavedQuerySummary,
  SaveQueryInput,
} from "./types";
import { demoPlatformMap } from "./demo-platform-map";
import { demoRunHistory } from "./demo-run-history";
import { demoDataCompleteness } from "./demo-data-completeness";

const delay = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) { reject(signal.reason); return; }
  const abort = () => { clearTimeout(timer); reject(signal?.reason); };
  const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, ms);
  signal?.addEventListener("abort", abort, { once: true });
});

const records: Record<string, ReconciliationRecord> = {
  "sale-4821": {
    id: "sale-4821",
    entity: "Sale #4821",
    entityType: "sale",
    fields: [
      {
        name: "quantity_sold",
        label: "Quantity sold",
        overridden: false,
        sources: [
          { source: "Lightspeed", value: "14" },
          { source: "Cooking the Books", value: "12" },
        ],
      },
      {
        name: "amount",
        label: "Net amount",
        overridden: false,
        sources: [
          { source: "Lightspeed", value: "$248.50" },
          { source: "Cooking the Books", value: "$212.00" },
        ],
      },
      {
        name: "gross_sales",
        label: "Gross sales",
        overridden: false,
        sources: [
          { source: "Lightspeed", value: "$260.00" },
          { source: "Cooking the Books", value: null },
        ],
      },
    ],
  },
  "sale-4836": {
    id: "sale-4836",
    entity: "Sale #4836",
    entityType: "sale",
    fields: [
      {
        name: "quantity_sold",
        label: "Quantity sold",
        overridden: false,
        sources: [
          { source: "Lightspeed", value: "3" },
          { source: "Cooking the Books", value: "3" },
        ],
      },
      {
        name: "amount",
        label: "Net amount",
        overridden: false,
        sources: [
          { source: "Lightspeed", value: "$54.00" },
          { source: "Cooking the Books", value: "$51.25" },
        ],
      },
    ],
  },
};

const connectorStatuses: ConnectorStatus[] = [
  { source: "LIGHTSPEED", connectorName: "lightspeed-sale-items", lastRunAt: "2026-12-04T00:00:00Z", status: "success", failureCount: 0, runnable: false,
    evidence: { runId: "demo-current-qualified", recordedStatus: "PARTIAL", qualifications: [{ type: "SALE_ITEM_METADATA_UNOBSERVED", message: "Receipt numbers are absent from some retained lines.", at: "2026-12-04T00:00:01Z", failureClass: "FALSE_FLAG" }], unresolvedRuns: 1, oldestUnresolvedRunId: "demo-old-parse", oldestFailureAt: "2026-10-28T00:00:00Z", heldDeliveries: [] } },
  { source: "LIGHTSPEED", connectorName: "lightspeed-insights", lastRunAt: "2026-09-20T09:05:00Z", status: "success", failureCount: 0, runnable: false },
  { source: "LIGHTSPEED", connectorName: "lightspeed-product-catalog", lastRunAt: "2026-09-19T08:00:00Z", status: "success", failureCount: 0, runnable: false },
  { source: "CTB", connectorName: "ctb-revenue", lastRunAt: "2026-09-20T09:00:00Z", status: "partial", failureCount: 1, runnable: true },
  { source: "OPENTABLE", connectorName: "opentable-csv-drop", lastRunAt: null, status: "never_run", failureCount: 0, runnable: false },
  { source: "OPENTABLE", connectorName: "opentable-reservations", lastRunAt: null, status: "never_run", failureCount: 0, runnable: false },
  { source: "OPENTABLE", connectorName: "opentable-reviews", lastRunAt: null, status: "never_run", failureCount: 0, runnable: false },
  { source: "OPENTABLE", connectorName: "opentable-menu-items", lastRunAt: null, status: "never_run", failureCount: 0, runnable: false },
  { source: "TANDA", connectorName: "tanda-api", lastRunAt: "2026-09-19T22:30:00Z", status: "failed", failureCount: 2, runnable: false },
];

let productExceptions: ReconciliationException[] = [
  {
    id: "2026-09-14:garlic aioli",
    recordId: "garlic aioli",
    entity: "garlic aioli",
    field: "garlic aioli",
    sources: [
      { source: "Lightspeed", value: "150 × $380.88" },
      { source: "Cooking the Books", value: "127 × $322.46" },
    ],
    status: "conflict",
  },
];

const productRecords: Record<string, ReconciliationRecord> = {
  "garlic aioli": {
    id: "garlic aioli",
    entity: "garlic aioli",
    entityType: "product",
    fields: [
      {
        name: "garlic aioli",
        label: "garlic aioli",
        sources: [
          { source: "Lightspeed", value: "150 × $380.88" },
          { source: "Cooking the Books", value: "127 × $322.46" },
        ],
        overridden: false,
      },
    ],
  },
};

function activityFixture(): ActivityPoint[] {
  const points: ActivityPoint[] = [];
  const today = new Date();
  for (let i = 13; i >= 0; i--) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    const date = day.toISOString().slice(0, 10);

    const failed = i === 2 || i === 7 ? 2 : i === 10 ? 1 : 0;
    const clean = 3 + (i % 3);
    points.push({ date, clean, failed });
  }
  return points;
}

const DEMO_PRODUCTS = ["garlic aioli", "pint carlton draught"];

let rules: ResolutionRule[] = [
  {
    id: "rule-1",
    entityType: "daily_sales",
    fieldKey: "daily_sales",
    strategy: "priority",
    sourcePriority: ["CTB", "LIGHTSPEED"],
    updatedAt: "2026-09-29T18:00:00Z",
    updatedBy: "Stirling Donaldson",
  },
  {
    id: "rule-2",
    entityType: "product_sales",
    fieldKey: "garlic aioli",
    strategy: "priority",
    sourcePriority: ["LIGHTSPEED", "CTB"],
    updatedAt: "2026-09-28T09:30:00Z",
    updatedBy: "Stirling Donaldson",
  },
  {
    id: "rule-3",
    entityType: "product_sales",
    fieldKey: "*",
    strategy: "manual",
    updatedAt: "2026-09-27T16:00:00Z",
    updatedBy: "Stirling Donaldson",
  },
];

let recomputeStatus: RecomputeStatus = {
  state: "complete",
  lastChangedAt: "2026-09-30T08:00:00Z",
};

let ruleAudit: RuleAuditEntry[] = [
  {
    ruleId: "rule-1",
    entityType: "daily_sales",
    fieldKey: "daily_sales",
    change: "created",
    at: "2026-09-29T18:00:00Z",
    by: "Stirling Donaldson",
  },
];

let reconciliationAudit: ReconciliationAuditEntry[] = [
  {
    kind: "rule",
    change: "created",
    entityType: "daily_sales",
    fieldKey: "daily_sales",
    source: null,
    reason: null,
    by: "Stirling Donaldson",
    at: "2026-09-29T18:00:00Z",
  },
  {
    kind: "override",
    change: "set",
    entityType: "daily_sales",
    fieldKey: "daily_sales",
    source: "Cooking the Books",
    reason: "Till reconciliation matched the bank.",
    by: "Stirling Donaldson",
    at: "2026-09-30T08:15:00Z",
  },
];

let demoThreads: ConversationThreadSummary[] = [
  {
    id: "thread-1",
    title: "What were sales last week?",
    updatedAt: "2026-10-05T09:12:00Z",
    provider: "openai", model: "demo-model",
    lastPreview: "Gross sales were $43,691.48 last week, up 4% on the week before…",
  },
  {
    id: "thread-2",
    title: "Show covers vs no-shows for the weekend",
    updatedAt: "2026-10-04T18:40:00Z",
    lastPreview: "Saturday had 214 covers and a 9.4% no-show rate.",
  },
];

const demoThreadMessages: Record<string, ConversationMessage[]> = {
  "thread-1": [
    {
      id: "m1",
      threadId: "thread-1",
      role: "user",
      content: "What were sales last week?",
      toolTrace: [],
      createdAt: "2026-10-05T09:11:00Z",
    },
    {
      id: "m2",
      threadId: "thread-1",
      role: "assistant", provider: "openai", model: "demo-model",
      content: "Gross sales were $43,691.48 last week, up 4% on the week before.",
      toolTrace: [
        { tool: "query_metric", description: "sales.gross over the last trading week", provenance: [] },
      ],
      createdAt: "2026-10-05T09:12:00Z",
    },
  ],
  "thread-2": [
    {
      id: "m3",
      threadId: "thread-2",
      role: "user",
      content: "Show covers vs no-shows for the weekend",
      toolTrace: [],
      createdAt: "2026-10-04T18:39:00Z",
    },
    {
      id: "m4",
      threadId: "thread-2",
      role: "assistant",
      content: "Saturday had 214 covers and a 9.4% no-show rate.",
      toolTrace: [
        { tool: "query_metric", description: "reservations.covers and no-shows", provenance: [] },
      ],
      createdAt: "2026-10-04T18:40:00Z",
    },
  ],
};

const demoRawRecords: RawRecordSummary[] = [
  {
    id: "raw-1",
    sourceSystem: "CTB",
    fetcherIdentity: "ctb-invoices-ajax",
    fetchMethod: "API",
    contentType: "application/json",
    characterEncoding: "UTF-8",
    fetchedAt: "2026-10-07T12:00:00Z",
    byteLength: 312,
    sha256: "0".repeat(64),
  },
  {
    id: "raw-2",
    sourceSystem: "LIGHTSPEED",
    fetcherIdentity: "lightspeed-insights",
    fetchMethod: "FILE_EXPORT",
    contentType: "application/json",
    characterEncoding: "UTF-8",
    fetchedAt: "2026-10-07T11:30:00Z",
    byteLength: 1540,
    sha256: "1".repeat(64),
  },
];

demoRawRecords.push({
  id: "raw-3",
  sourceSystem: "TANDA",
  fetcherIdentity: "tanda-timesheets",
  fetchMethod: "API",
  contentType: "application/json",
  characterEncoding: "UTF-8",
  fetchedAt: "2026-10-07T10:15:00Z",
  byteLength: 2210,
  sha256: "2".repeat(64),
});

const demoCanonicalEntities: EntityDescriptor[] = [
  { id: "daily_sales", label: "Daily sales", placeholder: false },
  { id: "product_sales", label: "Product sales", placeholder: false },
  { id: "invoice", label: "Invoices", placeholder: false },
  { id: "shift", label: "Shifts", placeholder: true },
];

const demoResolvedDomains: EntityDescriptor[] = [
  { id: "resolved_daily_sales", label: "Daily sales", placeholder: false },
  { id: "resolved_inventory_day", label: "Inventory day", placeholder: false },
];

const demoCanonicalRows: Record<string, GenericRow[]> = {
  daily_sales: [
    {
      id: "daily-1",
      columns: {
        source_system: "CTB",
        source_record_ref: "2026-10-05",
        trading_date: "2026-10-05",
        total_sales: "10865.7200",
      },
    },
  ],
  invoice: [
    {
      id: "invoice-1",
      columns: {
        source_system: "CTB",
        source_record_ref: "INV-1",
        invoice_number: "INV-1",
        supplier_name: "Acme Supplies",
      },
    },
  ],
};

const demoResolvedRows: Record<string, GenericRow[]> = {
  resolved_daily_sales: [
    {
      id: "2026-10-05",
      columns: {
        trading_date: "2026-10-05",
        total_sales: "10865.7200",
        resolution_type: "agreed",
        authoritative_source: "Lightspeed",
      },
    },
  ],
};

const demoPayments: PaymentRow[] = [
  {
    tradingDate: "2026-10-04",
    saleNumber: "SALE-1001",
    paymentTypeName: "Tyro",
    paymentTypeCode: "4",
    paymentSourceType: "EFTPOS",
    lspayPaymentMode: "Tyro",
    clearingAccount: "Westpac 123",
    amount: 45.5,
    tip: 2.0,
    tendered: 47.5,
    surcharge: 0,
    paymentCount: 1,
    tipCount: 1,
    reconciled: "Yes",
    registerCode: "REG-1",
    registerName: "Main Bar",
    staffName: "Stirling Donaldson",
    staffCode: "S-1",
    siteId: "SITE-1",
    customerName: null,
  },
  {
    tradingDate: "2026-10-04",
    saleNumber: "SALE-1001",
    paymentTypeName: "Cash",
    paymentTypeCode: "0",
    paymentSourceType: "CASH",
    lspayPaymentMode: null,
    clearingAccount: "Till",
    amount: 12.0,
    tip: 0,
    tendered: 20.0,
    surcharge: 0,
    paymentCount: 1,
    tipCount: 0,
    reconciled: "Yes",
    registerCode: "REG-1",
    registerName: "Main Bar",
    staffName: "Stirling Donaldson",
    staffCode: "S-1",
    siteId: "SITE-1",
    customerName: null,
  },
  {
    tradingDate: "2026-10-05",
    saleNumber: "SALE-1002",
    paymentTypeName: "Tyro",
    paymentTypeCode: "4",
    paymentSourceType: "EFTPOS",
    lspayPaymentMode: "Tyro",
    clearingAccount: "Westpac 123",
    amount: 78.9,
    tip: 3.5,
    tendered: 82.4,
    surcharge: 0,
    paymentCount: 1,
    tipCount: 1,
    reconciled: "Yes",
    registerCode: "REG-2",
    registerName: "Bistro",
    staffName: "Alex Smith",
    staffCode: "S-2",
    siteId: "SITE-1",
    customerName: "Table 12",
  },
  {
    tradingDate: "2026-10-05",
    saleNumber: "SALE-1002",
    paymentTypeName: "Visa",
    paymentTypeCode: "VISA",
    paymentSourceType: "EFTPOS",
    lspayPaymentMode: null,
    clearingAccount: "Westpac 123",
    amount: 30.0,
    tip: 0,
    tendered: 30.0,
    surcharge: 0.45,
    paymentCount: 1,
    tipCount: 0,
    reconciled: "Yes",
    registerCode: "REG-2",
    registerName: "Bistro",
    staffName: "Alex Smith",
    staffCode: "S-2",
    siteId: "SITE-1",
    customerName: "Table 12",
  },
];

const demoDeletedSales: DeletedSaleRow[] = [
  {
    tradingDate: "2026-10-04",
    saleNumber: "SALE-999",
    orderType: "Dine-in",
    note: "Voided — wrong table",
    totalIncTax: 120.0,
    totalExTax: 109.09,
    totalTax: 10.91,
    totalCost: 40.0,
    openedRegisterName: "Main Bar",
    deletedRegisterName: "Main Bar",
    staffName: "Stirling Donaldson",
    deletedByStaffName: "Stirling Donaldson",
    tableNumber: "8",
    siteId: "SITE-1",
    customerName: null,
  },
  {
    tradingDate: "2026-10-05",
    saleNumber: "SALE-998",
    orderType: "Takeaway",
    note: null,
    totalIncTax: 65.5,
    totalExTax: 59.55,
    totalTax: 5.95,
    totalCost: null,
    openedRegisterName: "Bistro",
    deletedRegisterName: "Bistro",
    staffName: "Alex Smith",
    deletedByStaffName: "Alex Smith",
    tableNumber: null,
    siteId: "SITE-1",
    customerName: "Walk-up",
  },
];

const demoSaleItems: SaleItemRow[] = [
  {
    saleClosedTenMinuteTime: "17:30:00",
    tradingDate: "2026-10-04",
    saleNumber: "SALE-1001",
    receiptLineId: "LINE-1",
    itemName: "pint carlton draught",
    productNumber: "P-100",
    sku: "SKU-100",
    categoryName: "Beer",
    quantitySold: 2,
    amount: 24.0,
    soldPriceIncTax: 12.0,
    totalTax: 2.18,
    costIncTax: 6.4,
    orderType: "Dine-in",
    saleType: "Sale",
    staffName: "Stirling Donaldson",
    registerName: "Main Bar",
    tableNumber: "8",
  },
  {
    tradingDate: "2026-10-04",
    saleNumber: "SALE-1001",
    receiptLineId: "LINE-2",
    itemName: "house red",
    productNumber: "P-101",
    sku: "SKU-101",
    categoryName: "Beer",
    quantitySold: 1,
    amount: 11.0,
    soldPriceIncTax: 11.0,
    totalTax: 1.0,
    costIncTax: 4.0,
    orderType: "Dine-in",
    saleType: "Sale",
    staffName: "Stirling Donaldson",
    registerName: "Main Bar",
    tableNumber: "8",
  },
  {
    tradingDate: "2026-10-05",
    saleNumber: "SALE-1002",
    receiptLineId: "LINE-3",
    itemName: "chicken schnitzel",
    productNumber: "P-200",
    sku: "SKU-200",
    categoryName: "Food",
    quantitySold: 1,
    amount: 26.5,
    soldPriceIncTax: 26.5,
    totalTax: 2.41,
    costIncTax: 9.8,
    orderType: "Dine-in",
    saleType: "Sale",
    staffName: "Alex Smith",
    registerName: "Bistro",
    tableNumber: "12",
  },
  {
    tradingDate: "2026-10-05",
    saleNumber: "SALE-1002",
    receiptLineId: "LINE-4",
    itemName: "parma",
    productNumber: "P-201",
    sku: "SKU-201",
    categoryName: "Food",
    quantitySold: 1,
    amount: 28.0,
    soldPriceIncTax: 28.0,
    totalTax: 2.55,
    costIncTax: 11.2,
    orderType: "Dine-in",
    saleType: "Sale",
    staffName: "Alex Smith",
    registerName: "Bistro",
    tableNumber: "12",
  },
];

const demoPaymentMix: PaymentMix[] = [
  { tradingDate: "2026-10-04", paymentTypeName: "Tyro", amount: 45.5, tip: 2.0, count: 1, hasConflict: false },
  { tradingDate: "2026-10-04", paymentTypeName: "Cash", amount: 12.0, tip: 0, count: 1, hasConflict: false },
  { tradingDate: "2026-10-05", paymentTypeName: "Tyro", amount: 78.9, tip: 3.5, count: 1, hasConflict: false },
  { tradingDate: "2026-10-05", paymentTypeName: "Visa", amount: 30.0, tip: 0, count: 1, hasConflict: false },
];

const demoDeletedSaleTotals: DeletedSaleDay[] = [
  { tradingDate: "2026-10-04", count: 1, totalIncTax: 120.0, totalTax: 10.91, hasConflict: false },
  { tradingDate: "2026-10-05", count: 1, totalIncTax: 65.5, totalTax: 5.95, hasConflict: false },
];

const demoSaleItemMix: SaleItemMix[] = [
  { tradingDate: "2026-10-04", categoryName: "Beer", quantity: 3, amount: 35.0, hasConflict: false },
  { tradingDate: "2026-10-05", categoryName: "Food", quantity: 2, amount: 54.5, hasConflict: false },
];

const demoForecastMetrics: ForecastMetric[] = [
  { metric: "sales.gross", name: "Gross sales", unit: "AUD", sourceDomain: "resolved_daily_sales", requiredPermission: "reconciliation.sales" },
  { metric: "sales.net", name: "Net sales", unit: "AUD", sourceDomain: "resolved_daily_sales", requiredPermission: "reconciliation.sales" },
  { metric: "reservations.covers", name: "Attendance proxy", unit: "count", sourceDomain: "resolved_reservation_day", requiredPermission: "reservations.metrics" },
  { metric: "reservations.bookings", name: "Bookings", unit: "count", sourceDomain: "resolved_reservation_day", requiredPermission: "reservations.metrics" },
  { metric: "labour.cost", name: "Labour cost (wages only)", unit: "AUD", sourceDomain: "resolved_labour_day", requiredPermission: "labour.cost" },
  { metric: "labour.scheduled_hours", name: "Scheduled hours", unit: "hours", sourceDomain: "resolved_labour_day", requiredPermission: "labour.hours" },
  { metric: "inventory.food_cost_percent", name: "Food cost % (unavailable)", unit: "%", sourceDomain: "derived", requiredPermission: "inventory.cost" },
];

function demoForecastSeries(historyTo: string, horizonDays: number): ForecastDayRow[] {
  const points: ForecastDayRow[] = [];
  const start = new Date(`${historyTo}T00:00:00Z`);
  for (let i = 0; i < horizonDays; i++) {
    const day = new Date(start);
    day.setUTCDate(day.getUTCDate() + 1 + i);
    const date = day.toISOString().slice(0, 10);
    const median = Math.round(9600 + 400 * Math.sin(i * 0.9) + i * 120);
    const spread = Math.round(median * 0.06);
    const publicHoliday = i === 3;
    points.push({
      date,
      median,
      p10: median - spread,
      p90: median + spread,
      food: Math.round(median * 0.45),
      bev: Math.round(median * 0.55),
      baseline: Math.round(median * 0.97),
      bookedCovers: 120 + (i % 5) * 15,
      observedBookedCovers: i === 2 ? null : 60 + (i % 5) * 10,
      publicHoliday,
      publicHolidayEve: i === 2,
      dayAfterPublicHoliday: i === 4,
      schoolHoliday: false,
      uniInSession: false,
      publicHolidayName: publicHoliday ? "Melbourne Cup" : null,
      weatherSource: "open-meteo",
      serviceTempMaxC: 18 + (i % 7),
      serviceRainMm: i % 3 === 0 ? 2.5 : 0,
    });
  }
  return points;
}

const demoForecastDiagnostics: ForecastDiagnostics = {
  modelVersion: "timesfm-3.0 + xgboost-twin",
  diagnosticModel: "xgboost",
  validationMethod: "recursive-holdout-v1",
  trainedRows: 287,
  reliable: true,
  warnings: [],
  features: [
    "day_of_week",
    "is_weekend",
    "is_friday",
    "is_saturday",
    "day_of_month",
    "booked_covers",
    "net_revenue_lag_7",
    "net_revenue_lag_14",
    "net_revenue_roll_mean_7",
    "net_revenue_roll_mean_28",
    "public_holiday",
    "service_temp_max_c",
    "service_rain_mm",
  ],
  shareFeatures: ["day_of_week", "is_weekend", "is_friday", "booked_covers", "service_temp_max_c"],
  holdoutNetXgboost: { mae: 421.5, rmse: 512.8, mape: 4.12, n: 72 },
  holdoutNetBaseline: { mae: 640.0, rmse: 780.0, mape: 6.25, n: 72 },
  holdoutFood: { mae: 205.0, rmse: 260.0, mape: 4.7, n: 72 },
  holdoutBev: { mae: 280.0, rmse: 350.0, mape: 5.8, n: 72 },
  cvNetXgboost: { mae: 445.0, rmse: 540.0, mape: 4.3, n: 215 },
  cvNetBaseline: { mae: 655.0, rmse: 800.0, mape: 6.4, n: 215 },
  beatsBaseline: true,
  importance: [
    { feature: "booked_covers", importance: 0.38 },
    { feature: "net_revenue_lag_7", importance: 0.21 },
    { feature: "net_revenue_dow_mean_4", importance: 0.14 },
    { feature: "is_friday", importance: 0.09 },
    { feature: "is_saturday", importance: 0.08 },
    { feature: "public_holiday", importance: 0.05 },
    { feature: "service_temp_max_c", importance: 0.03 },
    { feature: "day_of_month", importance: 0.02 },
  ],
  backtest: {
    rows: [
      { date: "2026-09-26", day: "Saturday", actualNet: 11820, predictedNet: 11240, error: 580, absPctError: 4.9, actualFood: 5320, predictedFood: 5060, actualBev: 6500, predictedBev: 6180, baselineNet: 10980 },
      { date: "2026-09-27", day: "Sunday", actualNet: 10450, predictedNet: 10780, error: -330, absPctError: 3.2, actualFood: 4700, predictedFood: 4850, actualBev: 5750, predictedBev: 5930, baselineNet: 10200 },
      { date: "2026-09-28", day: "Monday", actualNet: 7850, predictedNet: 7620, error: 230, absPctError: 2.9, actualFood: 3530, predictedFood: 3430, actualBev: 4320, predictedBev: 4190, baselineNet: 7400 },
      { date: "2026-09-29", day: "Tuesday", actualNet: 8100, predictedNet: 8420, error: -320, absPctError: 4.0, actualFood: 3645, predictedFood: 3790, actualBev: 4455, predictedBev: 4630, baselineNet: 7950 },
      { date: "2026-09-30", day: "Wednesday", actualNet: 11200, predictedNet: 10850, error: 350, absPctError: 3.1, actualFood: 5040, predictedFood: 4880, actualBev: 6160, predictedBev: 5970, baselineNet: 10400 },
    ],
    byWeekday: [
      { day: "Monday", n: 41, mae: 342.0, mape: 4.3, meanActual: 7950, meanPredicted: 7820 },
      { day: "Tuesday", n: 41, mae: 318.0, mape: 4.0, meanActual: 8230, meanPredicted: 8120 },
      { day: "Wednesday", n: 41, mae: 290.0, mape: 3.6, meanActual: 8100, meanPredicted: 8050 },
      { day: "Thursday", n: 41, mae: 305.0, mape: 3.8, meanActual: 8420, meanPredicted: 8310 },
      { day: "Friday", n: 41, mae: 380.0, mape: 4.2, meanActual: 9180, meanPredicted: 8950 },
      { day: "Saturday", n: 41, mae: 470.0, mape: 4.1, meanActual: 11850, meanPredicted: 11400 },
      { day: "Sunday", n: 41, mae: 440.0, mape: 4.2, meanActual: 10620, meanPredicted: 10300 },
    ],
    residualMean: 12.5,
    residualStd: 480.2,
    worstDays: [
      { date: "2026-10-03", day: "Saturday", actualNet: 12540, predictedNet: 11480, error: 1060, absPctError: 8.5, actualFood: 5640, predictedFood: 5170, actualBev: 6900, predictedBev: 6310, baselineNet: 11100 },
      { date: "2026-10-02", day: "Friday", actualNet: 9740, predictedNet: 9020, error: 720, absPctError: 7.4, actualFood: 4380, predictedFood: 4060, actualBev: 5360, predictedBev: 4960, baselineNet: 9300 },
    ],
  },
};

function buildCreatedForecastRun(input: CreateForecastInput): ForecastRun {
  const from = new Date(`${input.historyFrom}T00:00:00Z`);
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + 9);
  const historyTo = to.toISOString().slice(0, 10);
  return {
    id: "fc-1",
    status: "SUCCEEDED",
    targetMetric: input.target,
    covariates: [...input.covariates],
    historyFrom: input.historyFrom,
    historyTo,
    horizonDays: input.horizonDays,
    createdAt: "2026-10-06T02:30:00Z",
    series: demoForecastSeries(historyTo, input.horizonDays),
    errorMessage: null,
    modelVersion: "timesfm-1.0",
    diagnostics: demoForecastDiagnostics,
  };
}

let demoCreatedForecastRun: ForecastRun | null = null;

const demoForecastRuns: ForecastRun[] = [
  {
    id: "fc-2",
    status: "SUCCEEDED",
    targetMetric: "sales.net",
    covariates: ["reservations.covers"],
    historyFrom: "2026-09-26",
    historyTo: "2026-10-05",
    horizonDays: 7,
    createdAt: "2026-10-06T02:00:00Z",
    series: demoForecastSeries("2026-10-05", 7),
    errorMessage: null,
    modelVersion: "timesfm-1.0",
    diagnostics: demoForecastDiagnostics,
  },
  {
    id: "fc-1",
    status: "QUEUED",
    targetMetric: "reservations.covers",
    covariates: [],
    historyFrom: "2026-09-27",
    historyTo: "2026-10-06",
    horizonDays: 14,
    createdAt: "2026-10-06T01:30:00Z",
    series: null,
    errorMessage: null,
    modelVersion: null,
    diagnostics: null,
  },
];

const demoForecastComparison: ForecastComparison = {
  runId: "fc-2",
  mape: 0.0412,
  mae: 512.4,
  points: [
    { date: "2026-10-06", predictedMedian: 9600, actual: 9254.1 },
    { date: "2026-10-07", predictedMedian: 9913, actual: 10260.4 },
    { date: "2026-10-08", predictedMedian: 10152, actual: 9877.0 },
    { date: "2026-10-09", predictedMedian: 10416, actual: null },
    { date: "2026-10-10", predictedMedian: 10704, actual: null },
  ],
};

function inDateRange(date: string, from?: string, to?: string): boolean {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

const demoRecipeIngredients: Record<number, RecipeIngredient[]> = {
  3: [
    { parentRecipeId: 3, lineRecipeId: 3, lineRecipeName: "Cheeseburger", isSubRecipe: false, recipeDetailId: 101, stockId: 42, stockCode: "BUN", stockDescription: "Brioche bun", portionWeight: 1, unitOfMeasurement: "each", costPerQty: 0.9, costPerUnit: 0.9, supplierName: "Bakehouse", stockUomShortname: "each", stockUsable: 0, stockWastage: null, isBrokenLink: false },
    { parentRecipeId: 3, lineRecipeId: 3, lineRecipeName: "Cheeseburger", isSubRecipe: false, recipeDetailId: 102, stockId: 43, stockCode: "BEEF", stockDescription: "Beef patty", portionWeight: 180, unitOfMeasurement: "grams", costPerQty: 3.2, costPerUnit: 0.0178, supplierName: "Butcher", stockUomShortname: null, stockUsable: null, stockWastage: null, isBrokenLink: null },
    { parentRecipeId: 3, lineRecipeId: 3, lineRecipeName: "Cheeseburger", isSubRecipe: false, recipeDetailId: 103, stockId: 44, stockCode: "CHED", stockDescription: "Cheddar", portionWeight: 40, unitOfMeasurement: "grams", costPerQty: 0.8, costPerUnit: 0.02, supplierName: null, stockUomShortname: null, stockUsable: null, stockWastage: null, isBrokenLink: true },
    { parentRecipeId: 3, lineRecipeId: 3, lineRecipeName: "Cheeseburger", isSubRecipe: false, recipeDetailId: 104, stockId: null, stockCode: null, stockDescription: "Pickle", portionWeight: null, unitOfMeasurement: null, costPerQty: null, costPerUnit: null, supplierName: null, stockUomShortname: null, stockUsable: null, stockWastage: null, isBrokenLink: null },
    { parentRecipeId: 3, lineRecipeId: 900, lineRecipeName: "Aioli", isSubRecipe: true, recipeDetailId: 201, stockId: 7, stockCode: "GARLIC", stockDescription: "Garlic", portionWeight: 5, unitOfMeasurement: "grams", costPerQty: 0.1, costPerUnit: 0.02, supplierName: "Greengrocer", stockUomShortname: null, stockUsable: null, stockWastage: null, isBrokenLink: null },
    { parentRecipeId: 3, lineRecipeId: 900, lineRecipeName: "Aioli", isSubRecipe: true, recipeDetailId: 202, stockId: 8, stockCode: "EGG", stockDescription: "Egg yolk", portionWeight: 15, unitOfMeasurement: "grams", costPerQty: 0.12, costPerUnit: 0.008, supplierName: "Greengrocer", stockUomShortname: null, stockUsable: null, stockWastage: null, isBrokenLink: null },
    { parentRecipeId: 3, lineRecipeId: 901, lineRecipeName: "Burger Sauce", isSubRecipe: true, recipeDetailId: 301, stockId: 9, stockCode: "TOMATO", stockDescription: "Tomato sauce", portionWeight: 20, unitOfMeasurement: "grams", costPerQty: 0.15, costPerUnit: 0.0075, supplierName: null, stockUomShortname: null, stockUsable: null, stockWastage: null, isBrokenLink: null },
    { parentRecipeId: 3, lineRecipeId: 901, lineRecipeName: "Burger Sauce", isSubRecipe: true, recipeDetailId: 302, stockId: 10, stockCode: "MAYO", stockDescription: "Mayonnaise", portionWeight: 25, unitOfMeasurement: "grams", costPerQty: 0.2, costPerUnit: 0.008, supplierName: "Wholesaler", stockUomShortname: null, stockUsable: null, stockWastage: null, isBrokenLink: null },
  ],
};

const demoCategoryTaxonomy: CategoryNode[] = [
  { id: "cat-beer", name: "Beer", groupName: null, productCount: 24 },
  { id: "cat-mains", name: "Mains", groupName: null, productCount: 41 },
  { id: "cat-red-wine", name: "Red Wine", groupName: "Wine", productCount: 18 },
  { id: "cat-white-wine", name: "White Wine", groupName: "Wine", productCount: 14 },
  { id: "cat-desserts", name: "Desserts", groupName: "Sweets", productCount: 9 },
];

const demoCategoryDendrogram: DendrogramNode[] = [
  { id: "leaf-1", parentId: "merge-1", isLeaf: true, productNameKey: "pint carlton draught", mergeHeight: 0, size: 1 },
  { id: "leaf-2", parentId: "merge-1", isLeaf: true, productNameKey: "house red", mergeHeight: 0, size: 1 },
  { id: "leaf-3", parentId: "merge-2", isLeaf: true, productNameKey: "chicken schnitzel", mergeHeight: 0, size: 1 },
  { id: "leaf-4", parentId: "merge-2", isLeaf: true, productNameKey: "parma", mergeHeight: 0, size: 1 },
  { id: "leaf-5", parentId: "merge-3", isLeaf: true, productNameKey: "garlic aioli", mergeHeight: 0, size: 1 },
  { id: "merge-1", parentId: "root", isLeaf: false, productNameKey: null, mergeHeight: 0.35, size: 2 },
  { id: "merge-2", parentId: "merge-3", isLeaf: false, productNameKey: null, mergeHeight: 0.2, size: 2 },
  { id: "merge-3", parentId: "root", isLeaf: false, productNameKey: null, mergeHeight: 0.55, size: 3 },
  { id: "root", parentId: null, isLeaf: false, productNameKey: null, mergeHeight: 0.8, size: 5 },
];

const demoEmbeddingSpace: ProductPoint[] = [
  { productNameKey: "pint carlton draught", x: 0.82, y: 0.11, categoryId: "cat-beer", confidence: 0.94 },
  { productNameKey: "house red", x: 0.71, y: 0.05, categoryId: "cat-red-wine", confidence: 0.88 },
  { productNameKey: "chicken schnitzel", x: -0.4, y: 0.62, categoryId: "cat-mains", confidence: 0.9 },
  { productNameKey: "parma", x: -0.35, y: 0.55, categoryId: "cat-mains", confidence: 0.61 },
  { productNameKey: "garlic aioli", x: 0.2, y: -0.3, categoryId: null, confidence: null },
];

const demoCategoryAssignments: AssignmentRow[] = [
  { productNameKey: "chicken schnitzel", categoryId: "cat-mains", categoryName: "Mains", groupName: null, confidence: 0.9, source: "CLUSTERED", status: "ASSIGNED" },
  { productNameKey: "house red", categoryId: "cat-red-wine", categoryName: "Red Wine", groupName: "Wine", confidence: 0.88, source: "MANUAL", status: "ASSIGNED" },
  { productNameKey: "parma", categoryId: "cat-mains", categoryName: "Mains", groupName: null, confidence: 0.61, source: "CLUSTERED", status: "NEEDS_REVIEW" },
  { productNameKey: "pint carlton draught", categoryId: "cat-beer", categoryName: "Beer", groupName: null, confidence: 0.94, source: "JEV", status: "ASSIGNED" },
  { productNameKey: "garlic aioli", categoryId: null, categoryName: null, groupName: null, confidence: null, source: null, status: "UNASSIGNED" },
];

const demoClassificationRuns: ClassificationRun[] = [
  {
    id: "cls-1",
    kind: "FULL",
    status: "SUCCEEDED",
    productCount: 5,
    startedAt: "2026-10-06T02:00:00Z",
    finishedAt: "2026-10-06T02:01:00Z",
    errorMessage: null,
  },
];

const demoCategorySuggestions: CategorySuggestion[] = [
  {
    id: "sg-1",
    runId: "cls-1",
    name: "Craft Beer",
    groupName: "Beer",
    displayOrder: 0,
    hint: "merges 'pint carlton draught' and 'pale ale' clusters",
  },
  { id: "sg-2", runId: "cls-1", name: "House Wines", groupName: null, displayOrder: 1, hint: null },
];

const demoInvoiceSummaries: Omit<InvoiceDetail, "lines">[] = [
  { supplierName: "Paramount Liquor", invoiceNumber: "INV-1042", invoiceDate: "2026-09-28", dueDate: "2026-10-28", totalAmount: 154.0, purchaseNumber: "PO-88", hasPdf: true, amountExTax: 140.0, gstAmount: 14.0, freightAmount: 0 },
  { supplierName: "Paramount Liquor", invoiceNumber: "INV-1091", invoiceDate: "2026-09-21", dueDate: null, totalAmount: 240.02, purchaseNumber: "PO-91", hasPdf: false, amountExTax: 218.2, gstAmount: 21.82, freightAmount: 0 },
  { supplierName: "Oranges & Lemons", invoiceNumber: "INV-1103", invoiceDate: "2026-09-15", dueDate: "2026-10-15", totalAmount: null, purchaseNumber: null, hasPdf: true, amountExTax: null, gstAmount: null, freightAmount: null },
  { supplierName: "Sealane Beverages", invoiceNumber: "INV-0987", invoiceDate: "2026-09-08", dueDate: "2026-10-08", totalAmount: 512.0, purchaseNumber: "PO-77", hasPdf: false, amountExTax: null, gstAmount: null, freightAmount: null },
  { supplierName: "Paramount Liquor", invoiceNumber: "INV-SHARED", invoiceDate: "2026-08-01", dueDate: null, totalAmount: 110, purchaseNumber: null, hasPdf: false, amountExTax: 100, gstAmount: 10, freightAmount: 0 },
  { supplierName: "Sealane Beverages", invoiceNumber: "INV-SHARED", invoiceDate: "2026-08-01", dueDate: null, totalAmount: 220, purchaseNumber: null, hasPdf: false, amountExTax: 200, gstAmount: 20, freightAmount: 0 },
].map((item, index) => ({ ...item,
  invoiceId: `10000000-0000-0000-0000-${String(index + 1).padStart(12, "0")}`,
  supplierId: `20000000-0000-0000-0000-${String(["Paramount Liquor", "Oranges & Lemons", "Sealane Beverages"].indexOf(item.supplierName) + 1).padStart(12, "0")}`,
  canReadDocuments: true,
  pdfStatus: item.hasPdf ? "AVAILABLE" as const : "NOT_LINKED" as const,
  notices: ["Known ex-tax invoice-line subtotal; demo source coverage is unverified"],
}));

function graphInvoiceFixtures(supplier: string, from: string, to: string, byId: boolean): InvoiceGraphNode[] {
  return demoInvoiceSummaries.filter(i => (byId ? i.supplierId === supplier : i.supplierName === supplier)
    && inDateRange(i.invoiceDate, from, to)).map(i => ({invoiceId:i.invoiceId,invoiceNumber:i.invoiceNumber,
      invoiceDate:i.invoiceDate,totalAmount:i.totalAmount,amountExTax:i.amountExTax,
      purchaseNumber:i.purchaseNumber,pdfFilename:i.hasPdf ? i.invoiceNumber+".pdf" : null}));
}

function demoLines(header: Omit<InvoiceDetail, "lines">): LineGraphNode[] {
  if (header.invoiceNumber === "INV-SHARED") return [{ productNameKey: header.supplierName === "Sealane Beverages" ? "demo drink" : "demo food", stockCode: "DEMO", quantity: 1, unitCost: header.amountExTax, lineTotal: header.amountExTax ?? 0, uom: "EACH" }];
  return demoInvoiceLines[header.invoiceNumber] ?? [];
}

const demoInvoiceLines: Record<string, LineGraphNode[]> = {
  "INV-1042": [
    { productNameKey: "chicken breast", stockCode: "CB-1", quantity: 4, unitCost: 12.5, lineTotal: 50.0, uom: "CTN", lineTotalIncTax: 55.0, lineGstAmount: 5.0, lineTaxRate: 10, incGst: true },
    { productNameKey: "beef mince", stockCode: "BM-2", quantity: 10, unitCost: 9.0, lineTotal: 90.0, uom: "KG", lineTotalIncTax: 99.0, lineGstAmount: 9.0, lineTaxRate: 10, incGst: true },
  ],
  "INV-1091": [
    { productNameKey: "house red", stockCode: "HR-1", quantity: 12, unitCost: 8.25, lineTotal: 99.0, uom: "BT" },

    { productNameKey: "chicken breast", stockCode: "CB-1", quantity: 4, unitCost: 11.8, lineTotal: 47.2, uom: "CTN" },
    { productNameKey: "beef mince", stockCode: "BM-2", quantity: 8, unitCost: 9.0, lineTotal: 72.0, uom: "KG" },
  ],
};

const DEMO_OPENTABLE_FRAME =
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
let demoOpenTable: OpenTableSessionState = {
  state: "DISCONNECTED",
  mode: "INCREMENTAL",
  runStatus: null,
  detail: null,
  at: new Date().toISOString(),
};
let demoOpenTableViewer: OpenTableSessionHandlers | null = null;

function setDemoOpenTable(patch: Partial<OpenTableSessionState>) {
  demoOpenTable = { ...demoOpenTable, ...patch, at: new Date().toISOString() };
  demoOpenTableViewer?.onState(demoOpenTable);
}

function demoOpenTableSignedIn() {
  setDemoOpenTable({ state: "SYNCING", detail: "Signed in. Syncing; you can close this page" });
  setTimeout(() => {
    const opentable = connectorStatuses.find((c) => c.source === "OPENTABLE");
    if (opentable) {
      opentable.lastRunAt = new Date().toISOString();
      opentable.status = "success";
      opentable.failureCount = 0;
    }
    setDemoOpenTable({ state: "DONE", runStatus: "SUCCESS", detail: "Reservations, reviews and menu items are up to date." });
  }, 2500);
}

const demoReviews: ReviewView[] = [
  {
    reviewId: "rv-1001",
    source: "GOOGLE",
    reviewedAt: "2026-10-05T12:30:00Z",
    overallRating: null,
    foodRating: null,
    serviceRating: null,
    ambienceRating: null,
    valueRating: null,
    sentiment: "POSITIVE",
    sentimentConfidence: 0.92,
    predictedRating: 4.4,
    comment: "Lovely dinner and the staff were great.",
    guestName: "Sarah M.",
    aspects: [
      { aspect: "service", label: "POSITIVE", confidence: 0.91 },
      { aspect: "food", label: "NEUTRAL", confidence: 0.62 },
    ],
  },
  {
    reviewId: "rv-1002",
    source: "OPENTABLE",
    reviewedAt: "2026-10-04T19:10:00Z",
    overallRating: 5,
    foodRating: 5,
    serviceRating: 5,
    ambienceRating: 5,
    valueRating: 4,
    sentiment: "POSITIVE",
    sentimentConfidence: 0.97,
    predictedRating: 4.8,
    comment: "Faultless service from start to finish.",
    guestName: "James T.",
    aspects: [
      { aspect: "service", label: "POSITIVE", confidence: 0.96 },
      { aspect: "ambience", label: "POSITIVE", confidence: 0.88 },
    ],
  },
  {
    reviewId: "rv-1003",
    source: "OPENTABLE",
    reviewedAt: "2026-10-03T20:05:00Z",
    overallRating: 4,
    foodRating: 3,
    serviceRating: 4,
    ambienceRating: 4,
    valueRating: 4,
    sentiment: "NEUTRAL",
    sentimentConfidence: 0.71,
    predictedRating: 3.9,
    comment: "Food was decent, nothing special.",
    guestName: "Priya K.",
    aspects: [{ aspect: "food", label: "NEUTRAL", confidence: 0.7 }],
  },
  {
    reviewId: "rv-1004",
    source: "OPENTABLE",
    reviewedAt: "2026-10-02T18:45:00Z",
    overallRating: 3,
    foodRating: 4,
    serviceRating: 2,
    ambienceRating: 3,
    valueRating: 3,
    sentiment: "NEGATIVE",
    sentimentConfidence: 0.84,
    predictedRating: 3.1,
    comment: "Slow service and a long wait for mains.",
    guestName: "Dave R.",
    aspects: [{ aspect: "service", label: "NEGATIVE", confidence: 0.85 }],
  },
  {
    reviewId: "rv-1005",
    source: "GOOGLE",
    reviewedAt: "2026-10-01T13:20:00Z",
    overallRating: 2,
    foodRating: 2,
    serviceRating: 1,
    ambienceRating: 3,
    valueRating: 1,
    sentiment: "NEGATIVE",
    sentimentConfidence: 0.9,
    predictedRating: 2.6,
    comment: "Overpriced and the staff ignored us.",
    guestName: null,
    aspects: [
      { aspect: "service", label: "NEGATIVE", confidence: 0.89 },
      { aspect: "value", label: "NEGATIVE", confidence: 0.93 },
    ],
  },
  {
    reviewId: "rv-1006",
    source: "TRIPADVISOR",
    reviewedAt: "2026-09-30T21:00:00Z",
    overallRating: 4,
    foodRating: 4,
    serviceRating: 4,
    ambienceRating: 5,
    valueRating: 4,
    sentiment: "POSITIVE",
    sentimentConfidence: 0.88,
    predictedRating: 4.1,
    comment: "Great atmosphere, will be back.",
    guestName: "Liam O.",
    aspects: [{ aspect: "ambience", label: "POSITIVE", confidence: 0.9 }],
  },
];

const DEMO_SALES: SalesTrendPoint[] = [
  { date: "2026-10-01", total: 0 },
  { date: "2026-10-02", total: 33909.35 },
  { date: "2026-10-03", total: 39658.53 },
  { date: "2026-10-04", total: null },
  { date: "2026-10-05", total: 9880.28 },
];
function demoDashboardRange(from: string | undefined, to: string | undefined, days: number) {
  const end = to ?? "2026-10-05";
  const start = new Date(`${end}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - days + 1);
  const begin = from ?? start.toISOString().slice(0, 10);
  if (begin > end) throw new ApiError("VALIDATION_FAILED", "to is before from");
  return { from: begin, to: end };
}
function demoCoverage(from: string, to: string, observed: string[], unresolved: string[]): MetricCoverage {
  const dates: string[] = [];
  for (let d = from; d <= to;) {
    dates.push(d);
    const next = new Date(`${d}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    d = next.toISOString().slice(0, 10);
  }
  return { from, to, observedDates: dates.filter((d) => observed.includes(d) && !unresolved.includes(d)),
    unresolvedDates: dates.filter((d) => unresolved.includes(d)),
    absentDates: dates.filter((d) => !observed.includes(d) && !unresolved.includes(d)), expectedTradingPopulationKnown: false };
}
function demoCoverageNotices(c: MetricCoverage): string[] {
  if (!c.unresolvedDates.length && !c.absentDates.length) return [];
  return [`Incomplete subtotal: ${c.observedDates.length} observed day(s), ${c.unresolvedDates.length} unresolved day(s), ${c.absentDates.length} day(s) without a resolved record`];
}
function demoSalesTrend(requestedFrom?: string, requestedTo?: string): SalesTrendResult {
  const { from, to } = demoDashboardRange(requestedFrom, requestedTo, 14);
  const coverage = demoCoverage(from, to, DEMO_SALES.filter((p) => p.total != null).map((p) => p.date), ["2026-10-04"]);
  const dates = [...coverage.observedDates, ...coverage.unresolvedDates, ...coverage.absentDates].sort();
  return { points: dates.map((date) => ({ date, total: DEMO_SALES.find((p) => p.date === date)?.total ?? null })),
    notices: demoCoverageNotices(coverage),
    provenance: { metric: "sales.net", definitionVersion: "1", range: { from, to, calendar: "CALENDAR" },
      grain: "DAY", sourceDomain: "sales", dataFreshness: null,
      missingPeriods: [...coverage.unresolvedDates, ...coverage.absentDates].sort(), calculationVersion: "1", trust: null, coverage } };
}
function demoTopSellers(requestedFrom?: string, requestedTo?: string, limit = 5): TopSellersResult {
  const { from, to } = demoDashboardRange(requestedFrom, requestedTo, 30);
  if (limit <= 0) throw new ApiError("VALIDATION_FAILED", "limit must be positive");

  const coverage = demoCoverage(from, to, [], ["2026-10-05"]);
  const items: TopSeller[] = from <= "2026-10-05" && to >= "2026-10-05" ? [
    { name: "pint carlton draught", quantitySold: 493, amount: 7904.25, hasConflict: false },
    { name: "chicken schnitzel", quantitySold: 211, amount: 5591.5, hasConflict: false },
    { name: "parma", quantitySold: 132, amount: 3696, hasConflict: false },
    { name: "house red", quantitySold: 98, amount: 1078, hasConflict: false },
    { name: "garlic aioli", quantitySold: 150, amount: 380.88, hasConflict: true },
  ] : [];
  return { items: items.slice(0, limit), coverage, notices: [...demoCoverageNotices(coverage),
    "Ranked by known sales; full-period ranking unverified.", "An absent product row does not imply zero sales; product identity remains name-based and revenue tax basis is source-qualified."] };
}

let demoUsers: ManagedUser[] = [
  {
    id: "user-owner",
    email: "owner@goldys.example",
    displayName: "Fixture Owner",
    active: true,
    createdAt: "2026-09-19T09:00:00Z",
    self: true,
  },
  {
    id: "user-bar",
    email: "bar@goldys.example",
    displayName: "Bar Manager",
    active: true,
    createdAt: "2026-09-24T09:00:00Z",
    self: false,
  },
  {
    id: "user-kitchen",
    email: "kitchen@goldys.example",
    displayName: "Kitchen Lead",
    active: false,
    createdAt: "2026-10-02T09:00:00Z",
    self: false,
  },
];

let demoVenueSettings: VenueSettings = {
  address: "66 Goldys Street, Collingwood, VIC 3066", revision: 0,
  hours: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].map((day, i) => ({ day, opensAt: i < 4 ? "15:00" : "12:00", closesAt: i === 6 ? "23:00" : "01:30", closesNextDay: i !== 6, closed: false })),
};

const weeklyReportArchiveDemo = createWeeklyReportArchiveDemo(() => delay(300));

const demoInvoiceAcceptances = new Map<string, { acceptedAt: string; acceptedBy: string; acceptanceReason: string }>();

export const demoApi: Api = {
  ...weeklyReportArchiveDemo,
  async getActualObservationReport(from, to) {
    await delay(300);
    return demoActualObservationReport(from, to);
  },
  async getProductRankings(selection, options) {
    await delay(300);
    return demoSourceProductRankings(selection, options?.export);
  },
  async getVenueSettings() { await delay(300); return structuredClone(demoVenueSettings); },
  async saveVenueSettings(settings) {
    await delay(300);
    validateVenueSettings(settings);
    if (settings.revision !== demoVenueSettings.revision) throw new Error("Venue details changed since you opened them. Reload before saving.");
    demoVenueSettings = structuredClone({ ...settings, revision: settings.revision + 1 });
    return structuredClone(demoVenueSettings);
  },
  ...createWorkspaceDemo(),
  getWeeklyTargets: async week => { await delay(300); return demoWeeklyTargets(week); },
  saveWeeklyTargets: async input => { await delay(300); return saveDemoWeeklyTargets(input); },
  getWeeklyReport: async (from, weeks = 4, options) => {
    await delay(300, options?.signal);
    return demoWeeklyReport(from, weeks);
  },
  listUsers: async () => demoUsers.map(user => ({ ...user })),
  createUser: async input => {
    const created: ManagedUser = {
      id: crypto.randomUUID(),
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      active: true,
      createdAt: new Date().toISOString(),
      self: false,
    };
    demoUsers = [...demoUsers, created];
    return { ...created };
  },
  updateUser: async (id, input) => {
    const found = demoUsers.find(user => user.id === id);
    if (!found) throw new Error("Account not found");
    const updated: ManagedUser = {
      ...found,
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
    };
    demoUsers = demoUsers.map(user => (user.id === id ? updated : user));
    return { ...updated };
  },
  resetUserPassword: async () => {},
  async getDashboardBootstrap(options?: { signal?: AbortSignal }): Promise<DashboardBootstrap> {
    await delay(400, options?.signal);
    const inventory = await this.getInventorySummary("2026-09-25", "2026-10-24", options);
    return {
      summary: {
        ingestionCompleteness: 92,
        openConflicts: deriveExceptions(records).length + productExceptions.length,
        timeToDetectFailure: "42m avg",
        overrideUsage: { count: 3, period: "this week" },
      },
      latestSales: { date: "2026-10-05", total: 9880.28, authoritativeSource: "agreed" },
      salesTrend: demoSalesTrend(),
      activity: activityFixture(),
      topSellers: demoTopSellers(),
      coversToday: { covers: 132, bookings: 98, noShows: 4 },
      foodCost: { ...inventory, notices: inventory.notices ?? [] },
    };
  },

  async getDashboardSummary(options?: { signal?: AbortSignal }): Promise<DashboardSummary> {
    await delay(400, options?.signal);
    return {
      ingestionCompleteness: 92,
      openConflicts: deriveExceptions(records).length + productExceptions.length,
      timeToDetectFailure: "42m avg",
      overrideUsage: { count: 3, period: "this week" },
    };
  },

  async getDashboardActivity(from?: string, to?: string, options?: { signal?: AbortSignal }): Promise<ActivityPoint[]> {
    await delay(400, options?.signal);
    const all = activityFixture();
    return all.filter((p) => (!from || p.date >= from) && (!to || p.date <= to));
  },

  async listReconciliationExceptions(
    page: number,
    size: number,
  options?: { signal?: AbortSignal }): Promise<DataPage<ReconciliationException>> {
    await delay(400, options?.signal);
    const items = deriveExceptions(records);
    return { items: items.slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async getReconciliationRecord(id: string, options?: { signal?: AbortSignal }): Promise<ReconciliationRecord> {
    await delay(300, options?.signal);
    const record = records[id];
    if (!record) throw new ApiError("VALIDATION_FAILED", `No record with id ${id}.`);
    return record;
  },

  async getProductRecord(date: string, product: string, options?: { signal?: AbortSignal }): Promise<ReconciliationRecord> {
    await delay(300, options?.signal);
    const record = productRecords[product];
    if (!record) throw new ApiError("VALIDATION_FAILED", `No product record ${product}.`);
    return record;
  },

  async getIngestionRun(runId, options) {
    await delay(300, options?.signal);
    const lightspeed = runId === "demo-current-qualified" || runId === "demo-old-parse";
    const qualified = runId === "demo-current-qualified";
    const failures = lightspeed
      ? qualified
        ? [{ type: "SALE_ITEM_METADATA_UNOBSERVED", message: "Receipt numbers are absent from some retained lines.", at: "2026-12-04T00:00:01Z", scopes: [], note: true, failureClass: "FALSE_FLAG" as const }]
        : [
            { type: "PROCESSING_PARSED_FAILED", message: "Two sale-item windows could not be parsed.", at: "2026-12-04T00:00:01Z", scopes: [
              { scope: "sale-items:2026-12-01", failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: ["00000000-0000-0000-0000-000000000001"] },
              { scope: "sale-items:2026-12-02", failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: ["00000000-0000-0000-0000-000000000002"] },
            ], note: false, failureClass: "RECOVERABLE" as const },
          ]
      : [
          { type: "INVOICE_IDENTITY_WITHHELD", message: "Invoice 1 of 2 held for source identity review. Other invoices processed.", at: "2026-12-04T00:00:01Z", scopes: [
            { scope: "invoice:DEMO-1", failureType: "INVOICE_IDENTITY_WITHHELD", retainedRawIds: ["00000000-0000-0000-0000-000000000003"] },
            { scope: "invoice:DEMO-2", failureType: "INVOICE_IDENTITY_WITHHELD", retainedRawIds: [] },
          ], note: true, failureClass: "NEEDS_REVIEW" as const },
        ];
    return { runId, source: lightspeed ? "LIGHTSPEED" : "CTB", connectorName: lightspeed ? "lightspeed-sale-items" : "ctb-invoices", recordedStatus: runId === "demo-old-parse" ? "PARTIAL" : "SUCCESS", startedAt: "2026-12-04T00:00:00Z",
      reasons: failures.map((failure) => ({ type: failure.type, message: failure.message, at: failure.at, failureClass: failure.failureClass })),
      failures,
      stages: qualified
        ? [
            { stage: "PARSED", outcome: "SUCCESS", dataset: "lightspeed-sale-items", at: "2026-12-04T00:00:01Z" },
            { stage: "CANONICALIZED", outcome: "SUCCESS", dataset: "lightspeed-sale-items", at: "2026-12-04T00:00:02Z" },
          ]
        : lightspeed
          ? [{ stage: "PARSED", outcome: "FAILED", dataset: "sale-items:2026-12-01", at: "2026-12-04T00:00:01Z" }]
          : [
              { stage: "PARSED", outcome: "SUCCESS", dataset: "ctb-invoices", at: "2026-12-04T00:00:01Z" },
              { stage: "CANONICALIZED", outcome: "FAILED", dataset: "ctb-invoices", at: "2026-12-04T00:00:02Z" },
            ],
      rawRecords: [{ rawId: "00000000-0000-0000-0000-000000000001", sha256: "0".repeat(64), deliveryRef: "sale-items:2026-12-01", fetcherIdentity: lightspeed ? "lightspeed-sale-items" : "ctb-invoices", parentRawId: null }],
      moreRawRecords: false, companionRunIds: [], recoveryRunId: null, acquired: 1, processed: 0, deferred: 0 };
  },

  async listConnectorFailures(page, options) {
    await delay(300, options?.signal);
    return { items: page ? [] : [{ runId: "demo-retained-failure", source: "CTB", connectorName: "ctb-api", status: "PARTIAL" as const, startedAt: "2026-10-20T17:00:00Z", completedAt: "2026-10-20T17:01:00Z", failureType: "CONNECTOR_FETCH_FAILED", failureAt: "2026-10-20T17:01:00Z", failureCount: 1, scope: "UNKNOWN" as const, failureScopeCount: 1, failureScopes: [{ scope: "sale-items:2026-10-21", failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: ["00000000-0000-0000-0000-000000000001"] }] }], hasMore: false };
  },

  async listConnectorStatuses(options?: { signal?: AbortSignal }): Promise<ConnectorStatus[]> {
    await delay(400, options?.signal);
    return connectorStatuses;
  },

  async getConnectorRunHistory(days, options) {
    await delay(400, options?.signal);
    const history = demoRunHistory(days);
    const outcome = options?.outcome;
    return { ...history, recentRuns: history.recentRuns.filter(run => !outcome || run.status === outcome || (outcome === "problems" && ["PARTIAL", "FAILED"].includes(run.status)) || (outcome === "clean" && ["SUCCESS", "NO_NEW_DATA"].includes(run.status))) };
  },

  async getDataCompleteness(range, options) {
    await delay(300, options?.signal);
    return demoDataCompleteness(range);
  },

  async runConnector(source: string): Promise<ConnectorStatus> {
    await delay(600);
    const existing = connectorStatuses.find((c) => c.source === source);
    if (!existing) throw new ApiError("VALIDATION_FAILED", `Unknown source: ${source}`);
    existing.lastRunAt = new Date().toISOString();
    existing.status = "success";
    existing.failureCount = 0;
    return existing;
  },

  async retryInvoiceFiles(): Promise<void> {
    await delay(300);
  },

  async uploadLightspeedReceiptCsv() {
    await delay(300);
    return { rawId: "demo-receipt-import", distinctObservations: 2, qualification: "SOURCE_COVERAGE_UNVERIFIED" };
  },
  async getReceiptGroup(saleNumber, from, to, options) {
    await delay(300, options?.signal);
    return { receiptNumber: saleNumber, association: saleNumber === "DEMO-AMBIGUOUS" ? "AMBIGUOUS_TRANSACTION" : "TRANSACTION_IDENTITY_UNVERIFIED",
      coverage: "SOURCE_COVERAGE_UNVERIFIED", lineCount: demoSaleItems.filter(s => s.saleNumber === saleNumber && inDateRange(s.tradingDate, from, to)).length,
      transactions: saleNumber === "DEMO-AMBIGUOUS" ? [
        { siteNumber: 1, transactionId: "demo-sale", linkedTransactionId: "demo-refund", sourceLocalTime: "2026-10-28T19:49:15", net: 10, tax: 1, tip: 0, total: 11 },
        { siteNumber: 1, transactionId: "demo-refund", linkedTransactionId: "demo-sale", sourceLocalTime: "2026-10-28T20:55:51", net: -10, tax: -1, tip: 0, total: -11 },
      ] : [] };
  },
  async uploadConnectorCsv(connectorName: string, _file: File): Promise<void> {
    void _file;
    await delay(600);
    const connector = connectorStatuses.find((c) => c.connectorName === connectorName);
    if (connector) {
      connector.lastRunAt = new Date().toISOString();
      connector.status = "success";
      connector.failureCount = 0;
    }
  },

  async getOpenTableSession(options?: { signal?: AbortSignal }): Promise<OpenTableSessionState> {
    await delay(150, options?.signal);
    return demoOpenTable;
  },

  async startOpenTableSession(mode: OpenTableSyncMode): Promise<OpenTableSessionState> {
    await delay(300);
    if (demoOpenTable.state !== "SYNCING") {
      setDemoOpenTable({
        state: "LOGIN_REQUIRED",
        mode,
        runStatus: null,
        detail: "Demo: press Enter in the view to simulate signing in",
      });
      demoOpenTableViewer?.onFrame({ jpegBase64: DEMO_OPENTABLE_FRAME, width: 1280, height: 800 });
    }
    return demoOpenTable;
  },

  async sendOpenTableInput(input: OpenTableInput): Promise<void> {
    await delay(20);
    if (demoOpenTable.state !== "LOGIN_REQUIRED") return;
    if (input.type === "key" && input.action === "down" && input.key === "Enter") {
      demoOpenTableSignedIn();
    }
  },

  async endOpenTableSession(signOut: boolean): Promise<void> {
    await delay(150);
    void signOut;
    if (demoOpenTable.state === "LOGIN_REQUIRED") {
      setDemoOpenTable({ state: "DISCONNECTED", detail: null });
    }
    const viewer = demoOpenTableViewer;
    demoOpenTableViewer = null;
    viewer?.onClosed();
  },

  watchOpenTableSession(handlers: OpenTableSessionHandlers): () => void {
    demoOpenTableViewer?.onClosed();
    demoOpenTableViewer = handlers;
    handlers.onState(demoOpenTable);
    if (demoOpenTable.state === "LOGIN_REQUIRED") {
      handlers.onFrame({ jpegBase64: DEMO_OPENTABLE_FRAME, width: 1280, height: 800 });
    }
    return () => {
      if (demoOpenTableViewer === handlers) demoOpenTableViewer = null;
    };
  },

  async saveOverride(input: SaveOverrideInput): Promise<{ ok: true; recordId: string; field: string }> {
    await delay(500);
    const record = records[input.recordId];
    const field = record?.fields.find((f) => f.name === input.field);
    if (!record || !field) {
      throw new ApiError("VALIDATION_FAILED", "Unknown record or field.");
    }
    field.overridden = true;
    field.authoritativeSource = input.source;
    field.overrideReason = input.reason ?? null;
    field.overrideActor = "You";
    field.overrideAt = new Date().toISOString();
    reconciliationAudit = [
      {
        kind: "override",
        change: "set",
        entityType: "daily_sales",
        fieldKey: input.field,
        source: input.source,
        reason: input.reason ?? null,
        by: "You",
        at: new Date().toISOString(),
      },
      ...reconciliationAudit,
    ];
    return { ok: true, recordId: input.recordId, field: input.field };
  },

  async listProductExceptions(
    page: number,
    size: number,
  options?: { signal?: AbortSignal }): Promise<DataPage<ReconciliationException>> {
    await delay(400, options?.signal);
    return { items: productExceptions.slice(page * size, (page + 1) * size), total: productExceptions.length, page, size };
  },

  async saveProductOverride(input: ProductOverrideInput): Promise<OverrideResult> {
    await delay(500);
    const record = productRecords[input.product];
    if (!record) throw new ApiError("VALIDATION_FAILED", `Unknown product ${input.product}.`);
    record.fields[0].overridden = true;
    record.fields[0].authoritativeSource = input.source;
    record.fields[0].overrideReason = input.reason ?? null;
    record.fields[0].overrideActor = "You";
    record.fields[0].overrideAt = new Date().toISOString();
    productExceptions = productExceptions.filter((e) => e.recordId !== input.product);
    reconciliationAudit = [
      {
        kind: "override",
        change: "set",
        entityType: "product_sales",
        fieldKey: input.product,
        source: input.source,
        reason: input.reason ?? null,
        by: "You",
        at: new Date().toISOString(),
      },
      ...reconciliationAudit,
    ];
    return { ok: true, recordId: input.product, field: input.product };
  },

  async listResolutionRules(options?: { signal?: AbortSignal }): Promise<ResolutionRule[]> {
    await delay(400, options?.signal);
    return [...rules];
  },

  async saveResolutionRule(input: SaveResolutionRuleInput): Promise<ResolutionRule> {
    await delay(500);
    const now = new Date().toISOString();
    if (input.id) {
      const existing = rules.find((r) => r.id === input.id);
      if (!existing) throw new ApiError("VALIDATION_FAILED", `No rule with id ${input.id}.`);
      Object.assign(existing, {
        entityType: input.entityType,
        fieldKey: input.fieldKey,
        strategy: input.strategy,
        sourcePriority: input.sourcePriority,
        customLogic: input.customLogic,
        agreementTolerance: input.entityType === "daily_sales"
          ? input.agreementTolerance ?? (existing.entityType === "daily_sales" ? existing.agreementTolerance : undefined) ?? 0.01
          : null,
        updatedAt: now,
      });
      ruleAudit = [
        {
          ruleId: existing.id,
          entityType: existing.entityType,
          fieldKey: existing.fieldKey,
          change: "updated",
          at: now,
          by: "You",
        },
        ...ruleAudit,
      ];
      reconciliationAudit = [
        {
          kind: "rule",
          change: "updated",
          entityType: existing.entityType,
          fieldKey: existing.fieldKey,
          source: null,
          reason: null,
          by: "You",
          at: now,
        },
        ...reconciliationAudit,
      ];
      recomputeStatus = { state: "complete", lastChangedAt: now };
      return { ...existing };
    }
    const created: ResolutionRule = {
      id: `rule-${Date.now()}`,
      entityType: input.entityType,
      fieldKey: input.fieldKey,
      strategy: input.strategy,
      sourcePriority: input.sourcePriority,
      customLogic: input.customLogic,
      agreementTolerance: input.entityType === "daily_sales" ? input.agreementTolerance ?? 0.01 : null,
      updatedAt: now,
      updatedBy: "You",
    };
    rules = [...rules, created];
    ruleAudit = [
      {
        ruleId: created.id,
        entityType: created.entityType,
        fieldKey: created.fieldKey,
        change: "created",
        at: now,
        by: "You",
      },
      ...ruleAudit,
    ];
    reconciliationAudit = [
      {
        kind: "rule",
        change: "created",
        entityType: created.entityType,
        fieldKey: created.fieldKey,
        source: null,
        reason: null,
        by: "You",
        at: now,
      },
      ...reconciliationAudit,
    ];
    recomputeStatus = { state: "complete", lastChangedAt: now };
    return created;
  },

  async deleteResolutionRule(id: string): Promise<void> {
    await delay(400);
    const existing = rules.find((r) => r.id === id);
    if (!existing) throw new ApiError("VALIDATION_FAILED", `No rule with id ${id}.`);
    rules = rules.filter((r) => r.id !== id);
    ruleAudit = [
      {
        ruleId: null,
        entityType: existing.entityType,
        fieldKey: existing.fieldKey,
        change: "deleted",
        at: new Date().toISOString(),
        by: "You",
      },
      ...ruleAudit,
    ];
    reconciliationAudit = [
      {
        kind: "rule",
        change: "deleted",
        entityType: existing.entityType,
        fieldKey: existing.fieldKey,
        source: null,
        reason: null,
        by: "You",
        at: new Date().toISOString(),
      },
      ...reconciliationAudit,
    ];
  },

  async getRecomputeStatus(options?: { signal?: AbortSignal }): Promise<RecomputeStatus> {
    await delay(300, options?.signal);
    return { ...recomputeStatus };
  },

  async listRuleAudit(options?: { signal?: AbortSignal }): Promise<RuleAuditEntry[]> {
    await delay(300, options?.signal);
    return [...ruleAudit];
  },

  async listReconciliationAudit(page: number, size: number, options?: { signal?: AbortSignal }): Promise<DataPage<ReconciliationAuditEntry>> {
    await delay(300, options?.signal);
    return { items: [...reconciliationAudit], total: reconciliationAudit.length, page, size };
  },

  async listProducts(options?: { signal?: AbortSignal }): Promise<string[]> {
    await delay(300, options?.signal);
    return [...DEMO_PRODUCTS];
  },

  async listDailySales(filter: import("./types").SalesFilter, page: number, size: number, options?: RecordReadOptions): Promise<DataPage<DailySales>> {
    await delay(300, options?.signal);
    const all = [
      { date: "2026-10-05", source: "CTB", totalSales: 10865.72, gst: 985.44, net: 9880.28 },
      { date: "2026-10-04", source: "CTB", totalSales: 29605.13, gst: 2689.54, net: 26915.6 },
      { date: "2026-10-03", source: "CTB", totalSales: 43618.92, gst: 3960.39, net: 39658.53 },
    ];
    const items = all.filter(
      (r) => (!filter.source || `${r.source} ${sourceIdentity(r.source).label}`.toLowerCase().includes(filter.source.toLowerCase())) && (!filter.from || r.date >= filter.from) && (!filter.to || r.date <= filter.to),
    );
    return { items: sortRecords(items, validatedDemoSort(options?.sort, SORT_FIELDS.sales, "date"), recordSortValue, row => `${row.date}:${row.source}`).slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async getLatestSales(options?: { signal?: AbortSignal }): Promise<LatestSales> {
    await delay(300, options?.signal);
    return { date: "2026-10-05", total: 9880.28, authoritativeSource: "agreed" };
  },

  async getReservationSummary(date: string, options?: { signal?: AbortSignal }): Promise<import("./types").ReservationSummary | undefined> {
    await delay(300, options?.signal);
    return {
      date,
      bookings: 96,
      attended: 82,
      covers: 314,
      cancelled: 5,
      noShows: 9,
      walkIns: 12,
      avgPartySize: 3.83,
      noShowRate: 0.0938,
      bookingToCoverConversion: 0.8542,
    };
  },

  async getInventoryLines(
    from: string,
    to: string,
  options?: { signal?: AbortSignal }): Promise<import("./types").InventoryLineBreakdown> {
    await delay(300, options?.signal);
    return {
      from,
      to,
      unitCostByUom: [
        { uom: "KG", lineTotal: 4820.5, quantity: 310, unitCost: 15.55 },
        { uom: "EACH", lineTotal: 1240.0, quantity: 200, unitCost: 6.2 },
        { uom: null, lineTotal: 890.0, quantity: 120, unitCost: 7.42 },
      ],
      cogsBySupplier: [
        { supplier: "Paramount Liquor", lineTotal: 9240.0, wetAmount: 610.5, wetApplicability: "APPLICABLE", wetLineCount: 1, wetLines: [{ invoiceId: "demo-wine", invoiceNumber: "DEMO-WINE", product: "Wine purchase", applicability: "APPLICABLE", amount: 610.5 }] },
        { supplier: "Oranges & Lemons", lineTotal: 4820.5, wetAmount: null, wetApplicability: "NOT_APPLICABLE", wetLineCount: 1, wetLines: [{ invoiceId: "demo-food", invoiceNumber: "DEMO-FOOD", product: "Produce", applicability: "NOT_APPLICABLE", amount: null }] },
        { supplier: "Sealane Beverages", lineTotal: 1240.0, wetAmount: null, wetApplicability: "UNKNOWN", wetLineCount: 1, wetLines: [{ invoiceId: "demo-unclassified", invoiceNumber: "DEMO-UNKNOWN", product: "Unclassified purchase", applicability: "UNKNOWN", amount: null }] },
      ],
    };
  },

  async getWastage(from, to, options?: { signal?: AbortSignal }) {
    await delay(300, options?.signal);
    return demoWastage(from, to);
  },

  async getStocktakes(from, to, options?: { signal?: AbortSignal }) {
    await delay(300, options?.signal);
    return demoStocktakes(from, to);
  },

  async getStocktakeLines(stocktakeId, options?: { signal?: AbortSignal }) {
    await delay(300, options?.signal);
    return demoStocktakeLines(stocktakeId);
  },

  async getTopItemStockCover(horizonDays, options?: { signal?: AbortSignal }) {
    await delay(300, options?.signal);
    return demoStockCover(horizonDays);
  },

  async getInventoryObservations(from, to, kind, page, size, options?: { signal?: AbortSignal }) {
    options?.signal?.throwIfAborted();
    const examples: import("./types").InventoryObservation[] = [
      { kind: "COUNT", sourceSystem: "CTB", sourceRecordRef: "stocktake:demo:1",
        logicalId: "demo-count", date: to, productName: "Example flour", stockCode: "DEMO-1",
        quantity: 0, unit: "KG", unitSize: null, unitCost: null, sourceValue: null,
        area: "Kitchen", stocktakePartial: true, stocktakeLocked: false, parentSourceId: 1,
        recordedAt: `${to}T00:00:00Z` },
      { kind: "WASTE", sourceSystem: "CTB", sourceRecordRef: "wastage:demo:1",
        logicalId: "demo-waste", date: to, productName: "Example stock", stockCode: null,
        quantity: 2, unit: "EACH", unitSize: null, unitCost: 2.25, sourceValue: 4.5,
        area: null, stocktakePartial: null, stocktakeLocked: null, parentSourceId: 2,
        recordedAt: `${to}T00:00:00Z` },
    ];
    const matching = examples.filter(row => row.date >= from && row.date <= to && (kind === "ALL" || row.kind === kind));
    return { observations: matching.slice(page * size, (page + 1) * size), page, size,
      hasMore: matching.length > (page + 1) * size,
      notices: ["Recorded example observations; external source coverage is unverified. Counts are dated observations, not current balances. Source values retain an unverified currency, tax and valuation basis."] };
  },

  async getInventorySummary(from: string, to: string, options?: { signal?: AbortSignal }): Promise<InventorySummary> {
    await delay(300, options?.signal);
    return { from, to, purchases: 6950.5, wastage: 412.8, foodCostPercent: null, notices: ["Food cost % unavailable pending valuation evidence"] };
  },

  async getInvoiceGraphSuppliers(from: string, to: string, options?: { signal?: AbortSignal }): Promise<SupplierGraphNode[]> {
    await delay(300, options?.signal);
    void from;
    void to;
    return [
      { supplierId: "20000000-0000-0000-0000-000000000001", notices: ["Known ex-tax invoice-line purchases; external source coverage is unverified"], name: "Paramount Liquor", invoiceCount: 214, totalSpend: 9240.0 },
      { supplierId: "20000000-0000-0000-0000-000000000002", notices: ["Known ex-tax invoice-line purchases; external source coverage is unverified"], name: "Oranges & Lemons", invoiceCount: 98, totalSpend: 4820.5 },
      { supplierId: "20000000-0000-0000-0000-000000000003", notices: ["Known ex-tax invoice-line purchases; external source coverage is unverified"], name: "Sealane Beverages", invoiceCount: 51, totalSpend: 1240.0 },
      { name: "Unknown", invoiceCount: 0, totalSpend: 12.4, notices: ["Incomplete: supplier relationship unresolved; no number-only attribution applied"] },
    ];
  },

  async getInvoiceGraphInvoices(
    supplier: string,
    from: string,
    to: string,
  options?: { signal?: AbortSignal }): Promise<InvoiceGraphNode[]> {
    await delay(300, options?.signal);
    return graphInvoiceFixtures(supplier, from, to, false);
  },
  async getInvoiceGraphInvoicesById(supplierId: string, from: string, to: string, options?: { signal?: AbortSignal }) {
    await delay(300, options?.signal);
    return graphInvoiceFixtures(supplierId, from, to, true);
  },
  async getInvoiceGraphLinesById(invoiceId: string, options?: { signal?: AbortSignal }) {
    await delay(300, options?.signal);
    const header = demoInvoiceSummaries.find(i => i.invoiceId === invoiceId);
    if (!header) throw new ApiError("NOT_FOUND", "Unknown invoice");
    return demoLines(header);
  },

  async getPlatformMap(options?: { signal?: AbortSignal }) {
    await delay(300, options?.signal);
    return demoPlatformMap();
  },

  async getInvoiceCheck(id, options) {
    const flag = (await this.listInvoiceFlags(options)).find(flag => flag.id === id);
    if (!flag) throw new ApiError("NOT_FOUND", "Invoice check not found");
    return { flag, invoiceId: null, documents: [], canAccept: !flag.acceptedAt, canRetry: false, sourceAccess: true };
  },
  async acceptInvoiceCheck(id, reason) {
    if (!reason.trim() || reason.length > 2000) throw new ApiError("VALIDATION_FAILED", "Give a reason of 1 to 2000 characters");
    await this.getInvoiceCheck(id);
    demoInvoiceAcceptances.set(id, { acceptedAt: new Date().toISOString(), acceptedBy: "Demo owner", acceptanceReason: reason.trim() });
  },
  async retryInvoiceCheck() {
    throw new ApiError("VALIDATION_FAILED", "No retained PDF is available for this demo check");
  },
  async listInvoiceFlags(options?: { signal?: AbortSignal }): Promise<InvoiceIngestFlag[]> {
    await delay(300, options?.signal);
    return [
      { id: "demo-check-1", ...demoInvoiceAcceptances.get("demo-check-1"), flagType: "PDF_ONLY_LINE", invoiceNumber: "INV-1042", pdfFilename: "inv-1042.pdf", stockCode: "CB-1", detail: "PDF line has no matching CSV line", occurredAt: "2026-10-08T18:30:00Z" },
      { id: "demo-check-2", ...demoInvoiceAcceptances.get("demo-check-2"), flagType: "MISSING_PDF", invoiceNumber: "INV-1091", pdfFilename: null, stockCode: null, detail: "no PDF filename in CSV", occurredAt: "2026-10-09T00:24:00Z" },
    ];
  },

  async getInvoiceGraphLines(invoiceNumber: string, options?: { signal?: AbortSignal }): Promise<LineGraphNode[]> {
    await delay(300, options?.signal);
    const matches = demoInvoiceSummaries.filter(i => i.invoiceNumber === invoiceNumber);
    if (matches.length > 1) throw new ApiError("VALIDATION_FAILED", "Ambiguous invoice number");
    if (!matches.length) throw new ApiError("NOT_FOUND", "Unknown invoice");
    return demoLines(matches[0]);
  },

  async listInvoices(
    filter: InvoiceFilter,
    page: number,
    size: number,
  options?: RecordReadOptions): Promise<DataPage<InvoiceSummary>> {
    await delay(300, options?.signal);
    const items = demoInvoiceSummaries.filter(
      (i) =>
        (!filter.supplier || i.supplierName.toLowerCase().includes(filter.supplier.toLowerCase())) &&
        inDateRange(i.invoiceDate, filter.from, filter.to),
    );
    return { items: sortRecords(items, validatedDemoSort(options?.sort, SORT_FIELDS.invoices, "invoiceDate"), recordSortValue, row => row.invoiceId ?? `${row.supplierName}:${row.invoiceNumber}`).slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async getInvoiceById(id: string, options?: { signal?: AbortSignal }): Promise<InvoiceDetail> {
    await delay(300, options?.signal);
    const header = demoInvoiceSummaries.find(i => i.invoiceId === id);
    if (!header) throw new ApiError("NOT_FOUND", "Unknown invoice");
    return { ...header, numberAmbiguous: demoInvoiceSummaries.filter(i => i.invoiceNumber === header.invoiceNumber).length > 1, lines: demoLines(header) };
  },

  async getInvoiceDocuments(id: string, options?: { signal?: AbortSignal }) {
    await delay(300, options?.signal);
    const header = demoInvoiceSummaries.find(i => i.invoiceId === id);
    if (!header) throw new ApiError("NOT_FOUND", "Unknown invoice");
    return header.hasPdf ? [{ documentId: "30000000-0000-0000-0000-000000000001", filename: "demo-invoice.pdf", linkedAt: "2026-10-01T00:00:00Z" }] : [];
  },

  async getInvoice(invoiceNumber: string, options?: { signal?: AbortSignal }): Promise<InvoiceDetail> {
    await delay(300, options?.signal);
    const matches = demoInvoiceSummaries.filter((i) => i.invoiceNumber === invoiceNumber);
    if (matches.length > 1) throw new ApiError("VALIDATION_FAILED", "Ambiguous invoice number: use invoice identity");
    const header = matches[0];
    if (!header) throw new ApiError("NOT_FOUND", `No invoice ${invoiceNumber}.`);
    return { ...header, lines: demoInvoiceLines[invoiceNumber] ?? [] };
  },

  async getLabourSummary(from: string, to: string, options?: { signal?: AbortSignal }): Promise<LabourSummary> {
    await delay(300, options?.signal);
    return {
      days: [
        { date: to, department: "Bar", scheduledHours: 24, actualHours: null, scheduledCost: 850, actualCost: null, authoritativeSource: "TANDA", hasConflict: false },
        { date: from, department: "Kitchen", scheduledHours: 32, actualHours: 31.5, scheduledCost: 1100, actualCost: 1080, authoritativeSource: "TANDA", hasConflict: false },
      ],
      from,
      to,
      scheduledHours: 1184,
      actualHours: 1231.5,
      labourCost: 41872.4,
      variance: 47.5,
      hoursPerCover: 0.29,
      labourCostPerCover: 9.86,
      fohLabourCostPercent: 0.1412,
      bohLabourCostPercent: 0.1637,
    };
  },

  async listDailyCovers(from: string, to: string, options?: { signal?: AbortSignal }): Promise<DailyCovers[]> {
    await delay(300, options?.signal);
    return demoCovers(from, to);
  },

  async getProvenance(metricId: string, date: string, options?: { signal?: AbortSignal }): Promise<Provenance> {
    await delay(300, options?.signal);
    return demoProvenance(metricId, date);
  },

  async getTopSellers(from?: string, to?: string, limit?: number, options?: { signal?: AbortSignal }): Promise<TopSellersResult> {
    await delay(300, options?.signal);
    return demoTopSellers(from, to, limit);
  },

  async getSalesTrend(from?: string, to?: string, options?: { signal?: AbortSignal }): Promise<SalesTrendResult> {
    await delay(300, options?.signal);
    return demoSalesTrend(from, to);
  },

  async queryMetrics(query: MetricQuery, options?: { signal?: AbortSignal }): Promise<import("./types").MetricResult> {
    await delay(300, options?.signal);
    const provenance = {
      metric: query.metric,
      definitionVersion: "1",
      range: query.range,
      grain: query.grain,
      sourceDomain: "resolved_daily_sales",
      dataFreshness: new Date().toISOString(),
      missingPeriods: [],
      calculationVersion: "1",
      trust: null,
    };
    if (query.metric === "inventory.food_cost_percent") {
      return { metric: query.metric,
        series: [{ dimensionValue: null, points: [{ bucketStart: query.range.from, value: null, status: "UNRESOLVED" }] }],
        notices: ["Food cost % unavailable pending consumed-cost valuation evidence"], provenance };
    }
    if (query.metric === "product.top_sellers") {
      const result = demoTopSellers(query.range.from, query.range.to);
      return { metric: query.metric,
        items: result.items.map((t) => ({ label: t.name, primary: t.amount!, secondary: t.quantitySold!, hasConflict: t.hasConflict })),
        notices: result.notices,
        provenance: { ...provenance, sourceDomain: "product_sales", dataFreshness: null, missingPeriods: [...result.coverage.unresolvedDates, ...result.coverage.absentDates].sort(), coverage: result.coverage },
      };
    }
    return {
      metric: query.metric,
      series: [
        {
          dimensionValue: null,
          points: [{ bucketStart: query.range.from, value: 9582.11, status: null }],
        },
      ],
      notices: [],
      provenance,
    };
  },

  async listDashboards(options?: { signal?: AbortSignal }): Promise<SavedDashboardSummary[]> {
    loadDemoDashboards();
    await delay(300, options?.signal);
    return savedDashboards.map((d) => ({
      id: d.id,
      title: d.title,
      updatedAt: d.updatedAt,
      description: d.description,
      createdBy: d.createdBy,
      pinned: d.pinned,
      visibility: d.visibility,
    }));
  },

  async getDashboard(id: string, options?: { signal?: AbortSignal }): Promise<DashboardDocument> {
    loadDemoDashboards();
    await delay(300, options?.signal);
    const found = savedDashboards.find((d) => d.id === id);
    if (!found) throw new ApiError("VALIDATION_FAILED", `No dashboard with id ${id}.`);
    return structuredClone(found);
  },

  async saveDashboard(input: SaveDashboardInput): Promise<DashboardDocument> {
    loadDemoDashboards();
    await delay(400);
    const now = new Date().toISOString();
    const created: DashboardDocument = {
      id: `dash-${crypto.randomUUID()}`,
      schemaVersion: 2,
      title: input.title,
      description: input.description ?? null,
      layout: input.layout ?? "grid",
      widgets: input.widgets,
      filters: input.filters ?? emptyFilters(),
      visibility: input.visibility ?? "PRIVATE",
      pinned: false,
      createdBy: "You",
      createdAt: now,
      updatedAt: now,
    };
    savedDashboards = [created, ...savedDashboards];
    recordDemoRevision(created);
    persistDemoDashboards();
    return structuredClone(created);
  },

  async updateDashboard(id: string, input: SaveDashboardInput, options?: { autosave?: boolean }): Promise<DashboardDocument> {
    loadDemoDashboards();
    await delay(400);
    const found = savedDashboards.find((d) => d.id === id);
    if (!found) throw new ApiError("VALIDATION_FAILED", `No dashboard with id ${id}.`);
    found.title = input.title;
    found.description = input.description ?? null;
    found.layout = input.layout ?? "grid";
    found.widgets = input.widgets;
    found.filters = input.filters ?? emptyFilters();
    found.visibility = input.visibility ?? "PRIVATE";
    found.updatedAt = new Date().toISOString();
    if (options?.autosave && demoAutosaveRevisionOpen(found.id)) demoDashboardRevisions[found.id].splice(-1, 1, structuredClone(found));
    else recordDemoRevision(found);
    persistDemoDashboards();
    return structuredClone(found);
  },

  async deleteDashboard(id: string): Promise<void> {
    loadDemoDashboards();
    await delay(300);
    savedDashboards = savedDashboards.filter((d) => d.id !== id);
    delete demoDashboardRevisions[id];
    persistDemoDashboards();
  },

  async renderDashboard(id: string, options?: { signal?: AbortSignal }): Promise<RenderedWidget[]> {
    loadDemoDashboards();
    await delay(300, options?.signal);
    const found = savedDashboards.find((d) => d.id === id);
    if (!found) throw new ApiError("VALIDATION_FAILED", `No dashboard with id ${id}.`);

    return found.widgets.filter(w => w.renderType !== "heading" && w.renderType !== "text").map((w) => ({
      widgetId: w.id,
      widget: demoWidgetSpec(w, found.filters),
      deniedResource: null,
      trust: null,
      notices: ["Illustrative demo data, not live reporting."],
    }));
  },

  async listDashboardTemplates(options?: { signal?: AbortSignal }): Promise<DashboardTemplate[]> {
    loadDemoDashboards();
    await delay(300, options?.signal);
    return demoTemplates;
  },

  async listDashboardMetrics(options?: { signal?: AbortSignal }): Promise<DashboardMetric[]> {
    await delay(300, options?.signal);
    return demoDashboardMetrics;
  },

  async createDashboardFromTemplate(templateId: string): Promise<DashboardDocument> {
    loadDemoDashboards();
    await delay(400);
    const template = demoTemplates.find((t) => t.id === templateId);
    if (!template) throw new ApiError("VALIDATION_FAILED", `Unknown template: ${templateId}`);
    const now = new Date().toISOString();
    const created: DashboardDocument = {
      id: `dash-${crypto.randomUUID()}`,
      schemaVersion: 2,
      title: template.name,
      description: template.description,
      layout: "grid",
      widgets: template.widgets,
      filters: emptyFilters(),
      visibility: "PRIVATE",
      pinned: false,
      createdBy: "You",
      createdAt: now,
      updatedAt: now,
    };
    savedDashboards = [created, ...savedDashboards];
    recordDemoRevision(created);
    persistDemoDashboards();
    return structuredClone(created);
  },

  async listDashboardRevisions(id: string, options?: { signal?: AbortSignal }): Promise<DashboardRevisionSummary[]> {
    loadDemoDashboards();
    await delay(300, options?.signal);
    const found = savedDashboards.find((d) => d.id === id);
    if (!found) throw new ApiError("VALIDATION_FAILED", `No dashboard with id ${id}.`);
    return (demoDashboardRevisions[id] ?? [found]).map((d,index)=>({revision:index+1,createdBy:d.createdBy,createdAt:d.updatedAt})).reverse();
  },

  async restoreDashboardRevision(id: string, revision: number): Promise<DashboardDocument> {
    loadDemoDashboards();
    await delay(400);
    const found = savedDashboards.find((d) => d.id === id);
    if (!found) throw new ApiError("VALIDATION_FAILED", `No dashboard with id ${id}.`);
    const snapshot = demoDashboardRevisions[id]?.[revision - 1];
    if (!snapshot) {
      throw new ApiError("VALIDATION_FAILED", `No revision ${revision} for dashboard ${id}.`);
    }
    const restored = {...structuredClone(snapshot),updatedAt:new Date().toISOString()};
    savedDashboards = savedDashboards.map(d=>d.id===id?restored:d);
    recordDemoRevision(restored);
    persistDemoDashboards();
    return structuredClone(restored);
  },

  async toggleDashboardPin(id: string): Promise<DashboardDocument> {
    loadDemoDashboards();
    await delay(300);
    const found = savedDashboards.find((d) => d.id === id);
    if (!found) throw new ApiError("VALIDATION_FAILED", `No dashboard with id ${id}.`);
    found.pinned = !found.pinned;
    persistDemoDashboards();
    return structuredClone(found);
  },

  async getDashboardSharing(id: string, options?: { signal?: AbortSignal }): Promise<DashboardSharing> {
    loadDemoDashboards();
    await delay(300, options?.signal);
    const found = savedDashboards.find((d) => d.id === id);
    if (!found) throw new ApiError("VALIDATION_FAILED", `No dashboard with id ${id}.`);
    return { visibility: found.visibility, roles: [] };
  },

  async setDashboardSharing(id: string, sharing: DashboardSharing): Promise<DashboardSharing> {
    loadDemoDashboards();
    await delay(400);
    const found = savedDashboards.find((d) => d.id === id);
    if (!found) throw new ApiError("VALIDATION_FAILED", `No dashboard with id ${id}.`);
    found.visibility = sharing.visibility;
    persistDemoDashboards();
    return { ...sharing };
  },

  async listThreads(options?: { signal?: AbortSignal }): Promise<ConversationThreadSummary[]> {
    await delay(300, options?.signal);
    return [...demoThreads];
  },

  async getThread(id: string, options?: { signal?: AbortSignal }): Promise<ConversationThreadView> {
    await delay(300, options?.signal);
    const summary = demoThreads.find((t) => t.id === id);
    if (!summary) throw new ApiError("VALIDATION_FAILED", `No thread with id ${id}.`);
    return { id, title: summary.title, messages: demoThreadMessages[id] ?? [] };
  },

  async renameThread(id: string, title: string): Promise<ConversationThreadView> {
    await delay(400);
    const summary = demoThreads.find((t) => t.id === id);
    if (!summary) throw new ApiError("VALIDATION_FAILED", `No thread with id ${id}.`);
    summary.title = title;
    summary.updatedAt = new Date().toISOString();
    return { id, title, messages: demoThreadMessages[id] ?? [] };
  },

  async deleteThread(id: string): Promise<void> {
    await delay(300);
    demoThreads = demoThreads.filter((t) => t.id !== id);
    delete demoThreadMessages[id];
  },

  async listRawRecords(
    _filter: RawRecordFilter,
    page: number,
    size: number,
  options?: { signal?: AbortSignal }): Promise<DataPage<RawRecordSummary>> {
    await delay(300, options?.signal);
    const items = _filter.source
      ? demoRawRecords.filter((r) => r.sourceSystem.toLowerCase() === _filter.source!.toLowerCase())
      : demoRawRecords;
    return { items: items.slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async getRawRecord(id: string, options?: { signal?: AbortSignal }): Promise<RawRecordDetail> {
    await delay(300, options?.signal);
    const record = demoRawRecords.find((r) => r.id === id);
    if (!record) throw new ApiError("NOT_FOUND", `No raw record ${id}.`);
    return {
      summary: record,
      payload: '{"supplier": "Acme Supplies"}',
      isJson: true,
      sha256: record.sha256,
    };
  },

  async listCanonicalEntities(options?: { signal?: AbortSignal }): Promise<EntityDescriptor[]> {
    await delay(300, options?.signal);
    return demoCanonicalEntities;
  },

  async listCanonicalRows(entity: string, page: number, size: number, options?: RecordReadOptions): Promise<DataPage<GenericRow>> {
    await delay(300, options?.signal);
    const items = demoCanonicalRows[entity] ?? [];
    return { items: sortRecords(items, options?.sort?.field ? validatedDemoSort(options.sort, [...new Set(items.flatMap(row => Object.keys(row.columns)))], options.sort.field) : undefined, (row, field) => { const value = row.columns[field]; return value != null && /^(amount|total_|net_|gst|quantity|tip|covers|bookings|attended|cancelled|no_shows|walk_ins|payment_count|deleted_count|purchases|wastage|stock_on_hand|.*_cost|.*_hours|party_size)/.test(field) ? Number(value) : value; }, row => row.id).slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async listResolvedDomains(options?: { signal?: AbortSignal }): Promise<EntityDescriptor[]> {
    await delay(300, options?.signal);
    return demoResolvedDomains;
  },

  async listResolvedRows(domain: string, page: number, size: number, options?: RecordReadOptions): Promise<DataPage<GenericRow>> {
    await delay(300, options?.signal);
    const items = demoResolvedRows[domain] ?? [];
    return { items: sortRecords(items, options?.sort?.field ? validatedDemoSort(options.sort, [...new Set(items.flatMap(row => Object.keys(row.columns)))], options.sort.field) : undefined, (row, field) => { const value = row.columns[field]; return value != null && /^(amount|total_|net_|gst|quantity|tip|covers|bookings|attended|cancelled|no_shows|walk_ins|payment_count|deleted_count|purchases|wastage|stock_on_hand|.*_cost|.*_hours|party_size)/.test(field) ? Number(value) : value; }, row => row.id).slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async listPayments(
    filter: PaymentFilter,
    page: number,
    size: number,
  options?: RecordReadOptions): Promise<DataPage<PaymentRow>> {
    await delay(300, options?.signal);
    const items = demoPayments.filter(
      (p) =>
        inDateRange(p.tradingDate, filter.from, filter.to) &&
        (!filter.paymentType || p.paymentTypeName === filter.paymentType) &&
        (!filter.saleNumber || p.saleNumber === filter.saleNumber),
    );
    return { items: sortRecords(items, validatedDemoSort(options?.sort, SORT_FIELDS.payments, "tradingDate"), recordSortValue, row => JSON.stringify(row)).slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async listDeletedSales(
    filter: DeletedSaleFilter,
    page: number,
    size: number,
  options?: RecordReadOptions): Promise<DataPage<DeletedSaleRow>> {
    await delay(300, options?.signal);
    const items = demoDeletedSales.filter(
      (d) =>
        inDateRange(d.tradingDate, filter.from, filter.to) &&
        (!filter.saleNumber || d.saleNumber === filter.saleNumber),
    );
    return { items: sortRecords(items, validatedDemoSort(options?.sort, SORT_FIELDS.deleted, "tradingDate"), recordSortValue, row => `${row.siteId}:${row.tradingDate}:${row.saleNumber}`).slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async getSaleCosting(saleNumber: string, from: string, to: string, options?: { signal?: AbortSignal }): Promise<import("./types").SaleCosting> {
    await delay(300, options?.signal);
    const lines = demoSaleItems.filter((s) => s.saleNumber === saleNumber && inDateRange(s.tradingDate, from, to))
      .map((s) => ({ receiptLineId: s.receiptLineId, itemName: s.itemName, quantity: s.quantitySold, revenueIncTax: s.amount, revenueExTax: null,
        recipeId: s.receiptLineId === "LINE-3" ? 314 : null,
        recipeName: s.receiptLineId === "LINE-3" ? "Chicken Schnitzel" : null,
        matchMethod: s.receiptLineId === "LINE-3" ? "CTB_LINK" : null,
        costPerPortion: s.receiptLineId === "LINE-3" ? 9.8 : null,
        recipeCost: s.receiptLineId === "LINE-3" ? 9.8 : null,
        costObservedAt: s.receiptLineId === "LINE-3" ? "2026-10-05T04:00:00Z" : null,
        costSource: s.receiptLineId === "LINE-3" ? "CTB complete refresh" : null,
        status: s.receiptLineId === "LINE-3" ? "STALE_COST" : "UNMATCHED" }));
    return { lines, complete: false, recipeCost: null, grossProfit: null, margin: null, qualification: "TRANSACTION_IDENTITY_UNVERIFIED", recipeCostTaxBasis: "ASSUMED_EX_GST" };
  },

  async listSaleItems(
    filter: SaleItemFilter,
    page: number,
    size: number,
  options?: RecordReadOptions): Promise<DataPage<SaleItemRow>> {
    await delay(300, options?.signal);
    const items = demoSaleItems.filter(
      (s) =>
        inDateRange(s.tradingDate, filter.from, filter.to) &&
        (!filter.category || s.categoryName === filter.category) &&
        (!filter.saleNumber || s.saleNumber === filter.saleNumber),
    );
    return { items: sortRecords(items, validatedDemoSort(options?.sort, SORT_FIELDS.items, "tradingDate"), recordSortValue, row => `${row.siteNumber}:${row.tradingDate}:${row.receiptLineId}`).slice(page * size, (page + 1) * size), total: items.length, page, size };
  },

  async getPaymentImportQualification(from: string, to: string, options?: { signal?: AbortSignal }): Promise<import("./types").PaymentImportQualification> {
    await delay(300, options?.signal);
    const days = [{ date: "2026-10-03", count: 2 }, { date: "2026-10-04", count: 1 }].filter(day => inDateRange(day.date, from, to));
    const unresolvedRows = days.reduce((sum, day) => sum + day.count, 0);
    const affectedDates = days.map(day => day.date);
    return { unresolvedRows, affectedDates, hasUndatedRows: false, days, undatedRows: 0,
      notices: unresolvedRows ? [`Incomplete payment subtotal: ${unresolvedRows} payment import ${unresolvedRows === 1 ? "issue is" : "issues are"} awaiting recovery. Displayed amounts, tips and counts include accepted rows only. Affected dates: ${affectedDates.join(", ")}.`] : [] };
  },

  async getPaymentMix(from: string, to: string, options?: { signal?: AbortSignal }): Promise<PaymentMix[]> {
    await delay(300, options?.signal);
    return demoPaymentMix.filter((m) => inDateRange(m.tradingDate, from, to));
  },

  async getDeletedSaleTotals(from: string, to: string, options?: { signal?: AbortSignal }): Promise<DeletedSaleDay[]> {
    await delay(300, options?.signal);
    return demoDeletedSaleTotals.filter((d) => inDateRange(d.tradingDate, from, to));
  },

  async getSaleItemMix(from: string, to: string, options?: { signal?: AbortSignal }): Promise<SaleItemMix[]> {
    await delay(300, options?.signal);
    return demoSaleItemMix.filter((m) => inDateRange(m.tradingDate, from, to));
  },

  async listForecastMetrics(options?: { signal?: AbortSignal }): Promise<ForecastMetric[]> {
    await delay(300, options?.signal);
    return demoForecastMetrics.filter((m) => m.metric === "sales.net");
  },

  async createForecastRun(input: CreateForecastInput): Promise<ForecastRun> {
    await delay(400);
    if (input.target !== "sales.net" || input.covariates.length > 0) {
      throw new ApiError("VALIDATION_FAILED", "The net-revenue model uses fixed supporting inputs.");
    }
    demoCreatedForecastRun = buildCreatedForecastRun(input);
    return demoCreatedForecastRun;
  },

  async listForecastRuns(options?: { signal?: AbortSignal }): Promise<ForecastRun[]> {
    await delay(300, options?.signal);
    return demoForecastRuns;
  },

  async getForecastRun(id: string, options?: { signal?: AbortSignal }): Promise<ForecastRun> {
    await delay(300, options?.signal);
    if (demoCreatedForecastRun?.id === id) return demoCreatedForecastRun;
    const run = demoForecastRuns.find((r) => r.id === id);
    if (!run) throw new ApiError("VALIDATION_FAILED", `No forecast run with id ${id}.`);
    return run;
  },

  async getForecastComparison(id: string, options?: { signal?: AbortSignal }): Promise<ForecastComparison> {
    await delay(300, options?.signal);
    const run = demoForecastRuns.find((r) => r.id === id);
    if (!run) throw new ApiError("VALIDATION_FAILED", `No forecast run with id ${id}.`);
    return id === demoForecastComparison.runId
      ? demoForecastComparison
      : { runId: id, mape: null, mae: null, points: [] };
  },

  async getRecipeDetails(recipeId: number, options?: {signal?:AbortSignal}): Promise<import("./types").RecipeDetails | null> {
    await delay(300, options?.signal);
    const { demoRecipeDetails } = await import("./demo-recipe-details");
    return demoRecipeDetails(recipeId) ?? demoRecipeDetails(recipeId, (await demoApi.getRecipes(options)).find(recipe => recipe.recipeId === recipeId));
  },
  async getRecipeComposition(recipeId: number, options?: {signal?:AbortSignal}): Promise<import("./types").RecipeComposition | null> {
    await delay(300, options?.signal);
    return demoRecipeComposition(recipeId);
  },

  async getRecipeCatalog(options?: {signal?:AbortSignal}): Promise<import("./types").RecipeCatalog | null> {
    await delay(300, options?.signal);
    return { folders: [{ folderId: 0, parentId: null, name: "Recipes" }, { folderId: 1, parentId: 0, name: "Mains" }, { folderId: 2, parentId: 0, name: "Kids" }, { folderId: 3, parentId: 0, name: "Dessert" }, { folderId: 4, parentId: 0, name: "Prep" }], allocations: [], observedAt: new Date().toISOString() };
  },

  async getRecipes(options?: { signal?: AbortSignal }): Promise<RecipeCosting[]> {
    await delay(300, options?.signal);
    return ([
      { recipeId: 1, name: "Parma", folder: "Mains", portionSize: "1", costPerPortion: 6.0, actualCost: 7.2, costGap: 1.2, menuPrice: 18.5, margin: 12.5, gpPercent: 0.6757, menuState: "ON_MENU", priceSource: "CURRENT", lastSoldPrice: null, lastSoldCost: null, lastSoldDate: null },
      { recipeId: 2, name: "Kids Fish & Chippies", folder: "Kids", portionSize: "1 serve", costPerPortion: 4.1, actualCost: 4.5, costGap: 0.4, menuPrice: 12.0, margin: 7.9, gpPercent: 0.6583, menuState: "ON_MENU", priceSource: "CURRENT", lastSoldPrice: null, lastSoldCost: null, lastSoldDate: null },
      { recipeId: 3, name: "Cheeseburger", folder: "Mains", portionSize: "1", costPerPortion: 5.4, actualCost: 5.9, costGap: 0.5, menuPrice: 19.0, margin: 13.6, gpPercent: 0.7158, menuState: "ON_MENU", priceSource: "CURRENT", lastSoldPrice: null, lastSoldCost: null, lastSoldDate: null },
      { recipeId: 4, name: "Sticky Date Pudding", folder: "Dessert", portionSize: "6", costPerPortion: 1.9, actualCost: 2.1, costGap: 0.2, menuPrice: 11.0, margin: 9.1, gpPercent: 0.8273, menuState: "ON_MENU", priceSource: "CURRENT", lastSoldPrice: null, lastSoldCost: null, lastSoldDate: null },
      { recipeId: 5, name: "Eggplant Parmigiana", folder: "Mains", portionSize: "1", costPerPortion: 4.2, actualCost: null, costGap: 0.6, menuPrice: null, margin: 12.8, gpPercent: 0.7529, menuState: "OFF_MENU", priceSource: "HISTORICAL", lastSoldPrice: 17.0, lastSoldCost: 4.8, lastSoldDate: "2026-09-14" },
      { recipeId: 6, name: "Pickle Brine", folder: "Prep", portionSize: "1", costPerPortion: 0.8, actualCost: null, costGap: null, menuPrice: null, margin: null, gpPercent: null, menuState: "UNKNOWN", priceSource: "NONE", lastSoldPrice: null, lastSoldCost: null, lastSoldDate: null },
      { recipeId: 7, name: "", folder: "", portionSize: "1", costPerPortion: 0, actualCost: null, costGap: null, menuPrice: null, margin: null, gpPercent: null, menuState: "UNKNOWN", priceSource: "NONE", lastSoldPrice: null, lastSoldCost: null, lastSoldDate: null },
      { recipeId: 8, name: "Burger sauce", folder: "Prep", portionSize: "2 litres", costPerPortion: 17, actualCost: null, costGap: null, menuPrice: null, margin: null, gpPercent: null, menuState: "UNKNOWN", priceSource: "NONE", lastSoldPrice: null, lastSoldCost: null, lastSoldDate: null },
    ] satisfies RecipeCosting[]).map(recipe => ({...recipe, folderId: ({Mains:1, Kids:2, Dessert:3, Prep:4} as Record<string,number>)[recipe.folder ?? ""] ?? null, coverage: [3,8].includes(recipe.recipeId) ? "COMPLETE" : recipe.recipeId === 7 ? "DETAILS_MISSING" : "LEGACY", capturedAt: [3,8].includes(recipe.recipeId) ? "2026-10-20T02:00:00Z" : null, stale: recipe.recipeId === 3, costSource: "CTB", menuState: "UNKNOWN", margin: null, gpPercent: null, costGap: null}));
  },

  async getRecipeIngredients(recipeId: number, options?: { signal?: AbortSignal }): Promise<RecipeIngredient[]> {
    await delay(300, options?.signal);
    return demoRecipeIngredients[recipeId] ?? [];
  },

  async getReportingReviewQueue(domain, from, to, page) {
    await delay(300);
    const validDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
    if (!validDate(from) || !validDate(to) || to < from || (Date.parse(to)-Date.parse(from))/86400000 > 91 || !Number.isInteger(page) || page < 0 || page > 10000)
      throw new ApiError("VALIDATION_FAILED", "Use an ordered range up to 92 days and page 0–10000");
    const latest = (scope: string, key: string) => demoReportingMappings.slice().reverse()
      .filter(m => m.scope === scope && m.entityKey === key && m.effectiveFrom <= from)
      .sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom)).at(0);
    const salePolicy = latest("CTB_PRODUCT","site:0:code:8:20161229");
    const wastePolicy = latest("WASTE_LINE","wastage:1:1") ?? latest("CTB_RECIPE","388");
    const saleClassified = !!salePolicy && salePolicy.salesNature !== "UNKNOWN";
    const wasteClassified = !!wastePolicy && wastePolicy.salesNature !== "UNKNOWN";
    const isWaste = domain === "WASTAGE", isBasis = domain === "SALES_BASIS";
    const policy = isWaste ? wastePolicy : isBasis ? undefined : salePolicy;
    const item = {scope: isWaste ? "WASTE_LINE" as const : "CTB_PRODUCT" as const,
      sourceSystem: "CTB" as const, entityKey: isWaste ? "wastage:1:1" : isBasis ? "site:0:code:8:99999999" : "site:0:code:8:20161229",
      recipeId: isWaste ? 388 : null, names: isWaste ? "DEMO unknown recorded item" : isBasis ? "DEMO missing-tax product" : "DEMO Gnocchi - Pumpkin Butter Sage",
      firstDate: from, lastDate: to, observations: 1, knownExposure: isWaste || isBasis ? null : 788.6411,
      missingBasisGross: isBasis ? 110 : null, missingBasis: isWaste || isBasis ? 1 : 0, unresolved: 0,
      policies: policy ? `${policy.scope} ${policy.salesNature} from ${policy.effectiveFrom}: ${policy.reason}` : "No applicable policy",
      holds: isWaste ? "Missing historical cost" : isBasis ? "Missing tax observation" : policy ? "Explicit UNKNOWN withdrawal" : "No applicable policy",
      evidence: "DEMO exact observed identity; recipe evidence unavailable. Historical cost and tax basis unknown."};
    return {items: page === 0 && (isWaste || isBasis || !saleClassified) ? [item] : [], hasMore: false,
      days: [{date: from, salesCoverage: saleClassified ? 1 : 0.87, unclassifiedSales: saleClassified ? 0 : 788.6411, missingTax: 1, unresolved: 0, belowThreshold: !saleClassified}],
      wastage: {lines: 1, classifiedLines: wasteClassified ? 1 : 0, reasonLines: 0, missingCost: 1, missingDate: 0, knownValue: null, unknownValue: null}};
  },
  async getReportingMappings(to) { return structuredClone(demoReportingMappings.filter(m => m.effectiveFrom <= to).slice().reverse()); },
  async previewReportingMapping(mapping, through) {
    const reviewable = !mapping.entityKey.includes("ambiguous");
    return { mapping, reviewable, through, evidence: "DEMO observed identity; ambiguous aliases are held. Cafe dates and lifecycle are unknown.", observedRows: reviewable ? 4 : 0, knownAmount: reviewable ? 100 : null, amountBasis: "DEMO recorded source value; tax basis qualified", notes: ["DEMO append-only review; prior decisions remain. Effective date can restate history."] };
  },
  async saveReportingMapping(mapping) {
    if(!mapping.reason.trim() || !mapping.entityKey.trim()) throw new ApiError("VALIDATION_FAILED", "Identity and review reason required.");
    if(mapping.entityKey.includes("ambiguous") && mapping.salesNature !== "UNKNOWN") throw new ApiError("VALIDATION_FAILED", "Ambiguous identity.");
    demoReportingMappings.push(structuredClone(mapping));
  },
  async getClassifiedWastage(_from, _to, page) { return page === 0 ? [{sourceSystem:"CTB",sourceRecordRef:"wastage:1:1",rawRecordId:"demo",date:_from,name:"DEMO unknown recorded item",quantity:2,sourceUnitCost:null,unit:"each",unitSize:null,reason:null,supplier:null,recipeId:388,mappingRevisionId:null,mappingScope:null,mappingReason:null,salesNature:"UNKNOWN",stockBucket:"UNKNOWN",itemRole:"UNKNOWN",businessArea:"UNKNOWN",lifecycle:"UNKNOWN"}] : []; },
  async getCategoryTaxonomy(options?: { signal?: AbortSignal }): Promise<CategoryNode[]> {
    await delay(300, options?.signal);
    return demoCategoryTaxonomy;
  },

  async getCategoryDendrogram(options?: { signal?: AbortSignal }): Promise<DendrogramNode[]> {
    await delay(300, options?.signal);
    return demoCategoryDendrogram;
  },

  async getCategoryEmbeddingSpace(options?: { signal?: AbortSignal }): Promise<ProductPoint[]> {
    await delay(300, options?.signal);
    return demoEmbeddingSpace;
  },

  async getCategoryAssignments(status?: string, options?: { signal?: AbortSignal }): Promise<AssignmentRow[]> {
    await delay(300, options?.signal);
    if (!status) return demoCategoryAssignments;
    return demoCategoryAssignments.filter((a) => a.status === status);
  },

  async createCategory(input: CreateCategoryInput): Promise<CategoryNode> {
    await delay(400);
    const created: CategoryNode = {
      id: `cat-${Date.now()}`,
      name: input.name,
      groupName: input.groupName ?? null,
      productCount: 0,
    };
    demoCategoryTaxonomy.push(created);
    return created;
  },

  async renameCategory(id: string, input: UpdateCategoryInput): Promise<void> {
    await delay(400);
    const category = demoCategoryTaxonomy.find((c) => c.id === id);
    if (!category) throw new ApiError("VALIDATION_FAILED", `No category with id ${id}.`);
    if (input.description != null) category.description = input.description;
    if (input.name != null) category.name = input.name;
    if (input.groupName != null) category.groupName = input.groupName;
  },

  async deleteCategory(id: string): Promise<void> {
    await delay(400);
    const index = demoCategoryTaxonomy.findIndex((c) => c.id === id);
    if (index < 0) throw new ApiError("VALIDATION_FAILED", `No category with id ${id}.`);
    demoCategoryTaxonomy.splice(index, 1);
    for (const assignment of demoCategoryAssignments) {
      if (assignment.categoryId === id) {
        assignment.categoryId = null;
        assignment.categoryName = null;
        assignment.groupName = null;
        assignment.confidence = null;
        assignment.source = null;
        assignment.status = "UNASSIGNED";
      }
    }
  },

  async moveProduct(productNameKey: string, categoryId: string): Promise<void> {
    await delay(400);
    const assignment = demoCategoryAssignments.find((a) => a.productNameKey === productNameKey);
    if (assignment) {
      assignment.categoryId = categoryId;
      assignment.status = "ASSIGNED";
      assignment.source = "MANUAL";
    }
  },

  async clearProductOverride(productNameKey: string): Promise<void> {
    await delay(400);
    const assignment = demoCategoryAssignments.find((a) => a.productNameKey === productNameKey);
    if (assignment) {
      assignment.categoryId = null;
      assignment.categoryName = null;
      assignment.groupName = null;
      assignment.confidence = null;
      assignment.source = null;
      assignment.status = "UNASSIGNED";
    }
  },

  async runClassification(kind: ClassificationRunKind): Promise<void> {
    await delay(400);

    demoClassificationRuns.unshift({
      id: `cls-${Date.now()}`,
      kind,
      status: "RUNNING",
      productCount: null,
      startedAt: "2026-10-13T02:00:00Z",
      finishedAt: null,
      errorMessage: null,
    });
  },

  async getClassificationPreview(id: string): Promise<import("./types").ClassificationPreview> {
    await delay(300);
    return { runId: id, contextSnapshot: JSON.stringify({ businessContext: "DEMO: historical café membership and closure dates remain uncertain.", categoryOptions: [{categoryId: "demo-food", name: "Food"}] }),
      proposalSnapshot: JSON.stringify([{product: "porterhouse", categoryId: "demo-food", status: "NEEDS_REVIEW"}, {product: "ambiguous mixer", status: "AMBIGUOUS_IDENTITY_OR_RECIPE"}]), namingSnapshot: null };
  },

  async listClassificationRuns(options?: { signal?: AbortSignal }): Promise<ClassificationRun[]> {
    await delay(300, options?.signal);

    for (const run of demoClassificationRuns) {
      if (run.status === "RUNNING") {
        run.status = "SUCCEEDED";
        run.productCount = demoCategoryAssignments.length;
        run.finishedAt = "2026-10-13T02:01:00Z";
      }
    }
    return [...demoClassificationRuns];
  },

  async getReviewOverview(_from: string, _to: string, options?: { signal?: AbortSignal }): Promise<ReviewOverview> {
    await delay(300, options?.signal);
    void _from;
    void _to;
    return { total: 6, averageRating: 3.6, positive: 3, neutral: 1, negative: 2, wouldRecommendPct: 83.3 };
  },

  async getReviewSentimentTrend(_from: string, _to: string, options?: { signal?: AbortSignal }): Promise<SentimentBucket[]> {
    await delay(300, options?.signal);
    void _from;
    void _to;
    return [
      { periodStart: "2026-09-29", positive: 2, neutral: 1, negative: 1 },
      { periodStart: "2026-10-06", positive: 1, neutral: 0, negative: 1 },
    ];
  },

  async getReviewRatingTrend(_from: string, _to: string, options?: { signal?: AbortSignal }): Promise<RatingTrendBucket[]> {
    await delay(300, options?.signal);
    void _from;
    void _to;
    return [
      { periodStart: "2026-09-29", avgRating: 3.5, recommendPercent: 66.7 },
      { periodStart: "2026-10-06", avgRating: 4.0, recommendPercent: 100.0 },
    ];
  },

  async getReviewAspects(_from: string, _to: string, options?: { signal?: AbortSignal }): Promise<AspectSentimentSummary[]> {
    await delay(300, options?.signal);
    void _from;
    void _to;
    return [
      { aspect: "service", mentions: 4, positive: 2, neutral: 0, negative: 2 },
      { aspect: "food", mentions: 2, positive: 0, neutral: 2, negative: 0 },
      { aspect: "ambience", mentions: 2, positive: 2, neutral: 0, negative: 0 },
      { aspect: "value", mentions: 1, positive: 0, neutral: 0, negative: 1 },
    ];
  },

  async getReviewRatings(_from: string, _to: string, options?: { signal?: AbortSignal }): Promise<RatingBucket[]> {
    await delay(300, options?.signal);
    void _from;
    void _to;
    return [
      { stars: 1, given: 0, predicted: 0 },
      { stars: 2, given: 1, predicted: 0 },
      { stars: 3, given: 1, predicted: 1 },
      { stars: 4, given: 2, predicted: 3 },
      { stars: 5, given: 1, predicted: 1 },
    ];
  },

  async getReviewSources(_from: string, _to: string, options?: { signal?: AbortSignal }): Promise<SourceSummary[]> {
    await delay(300, options?.signal);
    void _from;
    void _to;
    return [
      { source: "GOOGLE", total: 2, averageRating: 2.0, positive: 1, negative: 1 },
      { source: "OPENTABLE", total: 3, averageRating: 4.0, positive: 1, negative: 1 },
      { source: "TRIPADVISOR", total: 1, averageRating: 4.0, positive: 1, negative: 0 },
    ];
  },

  async getReviews(filter: ReviewFilter, options?: { signal?: AbortSignal }): Promise<ReviewView[]> {
    await delay(300, options?.signal);

    const q = filter.query?.trim().toLowerCase();
    const aspect = filter.aspect?.toLowerCase();
    const sentiment = filter.sentiment?.toLowerCase();
    return demoReviews.filter((r) => {
      const day = r.reviewedAt.slice(0, 10);
      if (filter.from && day < filter.from) return false;
      if (filter.to && day > filter.to) return false;
      if (filter.source && r.source !== filter.source) return false;
      if (sentiment && (r.sentiment ?? "").toLowerCase() !== sentiment) return false;
      if (aspect && !r.aspects.some((a) => a.aspect.toLowerCase() === aspect)) return false;
      if (filter.minRating != null && (r.overallRating == null || r.overallRating < filter.minRating)) return false;
      if (q && !(r.comment ?? "").toLowerCase().includes(q) && !(r.guestName ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  },

  async getCategorySuggestions(options?: { signal?: AbortSignal }): Promise<CategorySuggestion[]> {
    await delay(300, options?.signal);
    return [...demoCategorySuggestions];
  },

  async addCategorySuggestion(input: {
    name: string;
    groupName?: string | null;
  }): Promise<CategorySuggestion> {
    await delay(300);
    const suggestion: CategorySuggestion = {
      id: `sg-${Date.now()}`,
      runId: null,
      name: input.name,
      groupName: input.groupName ?? null,
      displayOrder: demoCategorySuggestions.length,
      hint: null,
    };
    demoCategorySuggestions.push(suggestion);
    return suggestion;
  },

  async updateCategorySuggestion(
    id: string,
    input: { name?: string | null; groupName?: string | null },
  ): Promise<void> {
    await delay(300);
    const suggestion = demoCategorySuggestions.find((s) => s.id === id);
    if (!suggestion) return;
    if (input.name != null) suggestion.name = input.name;
    if (input.groupName != null) suggestion.groupName = input.groupName === "" ? null : input.groupName;
  },

  async deleteCategorySuggestion(id: string): Promise<void> {
    await delay(300);
    const index = demoCategorySuggestions.findIndex((s) => s.id === id);
    if (index >= 0) demoCategorySuggestions.splice(index, 1);
  },

  async applyCategorySuggestions(): Promise<CategoryNode[]> {
    await delay(400);
    const created: CategoryNode[] = [];
    for (const suggestion of [...demoCategorySuggestions]) {
      if (!demoCategoryTaxonomy.some((c) => c.name === suggestion.name)) {
        const category: CategoryNode = {
          id: `cat-${suggestion.name.toLowerCase().replace(/\s+/g, "-")}`,
          name: suggestion.name,
          groupName: suggestion.groupName,
          productCount: 0,
        };
        demoCategoryTaxonomy.push(category);
        created.push(category);
      }
    }
    demoCategorySuggestions.length = 0;
    return created;
  },

  async listQueryDatasets(options?: { signal?: AbortSignal }): Promise<QueryDataset[]> {
    await delay(300, options?.signal);
    return demoQueryDatasets;
  },

  async listQueryFields(dataset: string, options?: { signal?: AbortSignal }): Promise<QueryField[]> {
    await delay(200, options?.signal);
    const found = demoQueryDatasets.find((d) => d.id === dataset);
    return found ? found.fields : [];
  },

  async listQueryRelationships(options?: { signal?: AbortSignal }): Promise<QueryRelationship[]> {
    await delay(200, options?.signal);
    return demoQueryRelationships;
  },

  async runQuery(plan: QueryPlan): Promise<QueryResult> {
    await delay(400);
    return buildDemoQueryResult(plan);
  },

  async listSavedQueries(options?: { signal?: AbortSignal }): Promise<SavedQuerySummary[]> {
    await delay(300, options?.signal);
    return demoSavedQueries.map(({ id, title, revision, createdAt, updatedAt }) => ({
      id,
      title,
      revision,
      createdAt,
      updatedAt,
    }));
  },

  async getSavedQuery(id: string, options?: { signal?: AbortSignal }): Promise<SavedQueryDetail> {
    await delay(300, options?.signal);
    const found = demoSavedQueries.find((q) => q.id === id);
    if (!found) throw new ApiError("NOT_FOUND", "Saved query not found");
    return found;
  },

  async createSavedQuery(input: SaveQueryInput): Promise<SavedQueryDetail> {
    await delay(400);
    const created: SavedQueryDetail = {
      id: `sq-${demoSavedQueries.length + 1}`,
      title: input.title,
      plan: input.plan,
      revision: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    demoSavedQueries.unshift(created);
    return created;
  },

  async updateSavedQuery(id: string, input: SaveQueryInput): Promise<SavedQueryDetail> {
    await delay(400);
    const index = demoSavedQueries.findIndex((q) => q.id === id);
    if (index < 0) throw new ApiError("NOT_FOUND", "Saved query not found");
    demoSavedQueries[index] = {
      ...demoSavedQueries[index],
      title: input.title,
      plan: input.plan,
      revision: demoSavedQueries[index].revision + 1,
      updatedAt: new Date().toISOString(),
    };
    return demoSavedQueries[index];
  },

  async deleteSavedQuery(id: string): Promise<void> {
    await delay(300);
    const index = demoSavedQueries.findIndex((q) => q.id === id);
    if (index >= 0) demoSavedQueries.splice(index, 1);
  },

  async listSavedQueryRevisions(id: string, options?: { signal?: AbortSignal }): Promise<SavedQueryRevision[]> {
    await delay(300, options?.signal);
    const found = demoSavedQueries.find((q) => q.id === id);
    if (!found) return [];
    return Array.from({ length: found.revision }, (_, i) => ({
      revision: found.revision - i,
      createdBy: "owner@goldys.example",
      createdAt: found.updatedAt,
    }));
  },

  async restoreSavedQuery(id: string, revision: number): Promise<SavedQueryDetail> {
    await delay(400);
    const found = demoSavedQueries.find((q) => q.id === id);
    if (!found) throw new ApiError("NOT_FOUND", "Saved query not found");
    return { ...found, revision: revision };
  },

  async runSavedQuery(id: string): Promise<QueryResult> {
    await delay(400);
    const found = demoSavedQueries.find((q) => q.id === id);
    if (!found) throw new ApiError("NOT_FOUND", "Saved query not found");
    return buildDemoQueryResult(found.plan);
  },
};

const demoQueryDatasets: QueryDataset[] = [
  {
    id: "resolved_daily_sales",
    table: "resolved_daily_sales",
    readMode: "RESOLVED",
    grain: "one trading day",
    permission: "reconciliation.sales",
    currentFact: false,
    fields: [
      field("trading_date", "trading_date", "DATE", null, "DIMENSION"),
      field("total_sales", "total_sales", "DECIMAL", "AUD", "MEASURE"),
      field("net_sales", "net_sales", "DECIMAL", "AUD", "MEASURE"),
      field("gst", "gst", "DECIMAL", "AUD", "MEASURE"),
      field("authoritative_source", "authoritative_source", "TEXT", null, "DIMENSION"),
      field("has_conflict", "has_conflict", "BOOLEAN", null, "DIMENSION"),
    ],
  },
  {
    id: "invoice",
    table: "canonical_invoice",
    readMode: "CANONICAL_DIRECT",
    grain: "one invoice header",
    permission: "inventory.cost",
    currentFact: true,
    fields: [
      field("invoice_number", "invoice_number", "TEXT", null, "DIMENSION"),
      field("supplier_name", "supplier_name", "TEXT", null, "DIMENSION"),
      field("invoice_date", "invoice_date", "DATE", null, "DIMENSION"),
      field("total_amount", "total_amount", "DECIMAL", "AUD", "MEASURE"),
      field("amount_ex_tax", "amount_ex_tax", "DECIMAL", "AUD", "MEASURE"),
    ],
  },
  {
    id: "invoice_line",
    table: "canonical_invoice_line",
    readMode: "CANONICAL_DIRECT",
    grain: "one invoice line item",
    permission: "inventory.cost",
    currentFact: true,
    fields: [
      field("product_name_key", "product_name_key", "TEXT", null, "DIMENSION"),
      field("stock_code", "stock_code", "TEXT", null, "DIMENSION"),
      field("quantity", "quantity", "DECIMAL", "each", "MEASURE"),
      field("unit_cost", "unit_cost", "DECIMAL", "AUD", "MEASURE"),
      field("line_total", "line_total", "DECIMAL", "AUD", "MEASURE"),
    ],
  },
];

function field(
  name: string,
  column: string,
  type: QueryField["type"],
  unit: string | null,
  kind: QueryField["kind"],
): QueryField {
  return { name, column, type, unit, nullable: true, kind, permission: null };
}

const demoSavedQueries: SavedQueryDetail[] = [];

const demoQueryRelationships: QueryRelationship[] = [
  {
    id: "invoice_lines",
    from: "invoice",
    to: "invoice_line",
    joinKeys: [{ fromField: "logical_entity_id", toField: "invoice_logical_id" }],
    cardinality: "ONE_TO_MANY",
    fanoutRisk: true,
    permission: "inventory.cost",
  },
];

async function buildDemoQueryResult(plan: QueryPlan): Promise<QueryResult> {
  const dataset = demoQueryDatasets.find((d) => d.id === plan.dataset);
  const columns = plan.select.map((s) => {
    const field = dataset?.fields.find((f) => f.name === s.field);
    return { name: s.field, type: field?.type ?? "TEXT", unit: field?.unit ?? null };
  });
  const rows: QueryResult["rows"] = [
    columns.map((c) => (c.type === "DECIMAL" ? 1234.5 : c.type === "TEXT" ? "sample" : null)),
    columns.map((c) => (c.type === "DECIMAL" ? 890.25 : c.type === "TEXT" ? "sample" : null)),
  ];
  return {
    columns,
    rows,
    notices: ["Demo query uses synthetic example rows", ...(plan.select.some((item) => item.aggregate)
      ? ["Incomplete: aggregates cover example observations only; expected coverage is unverified"] : [])],
    pagination: { limit: plan.limit, offset: plan.offset, truncated: false },
    semantics: {
      currentFact: dataset?.currentFact ?? false,
      grain: dataset?.grain ?? "n/a",
      readMode: dataset?.readMode ?? "RESOLVED",
      datasets: [plan.dataset, ...(plan.joins ?? [])],
      asOf: new Date().toISOString(),
    },
  };
}

let savedDashboards: DashboardDocument[] = [];
let demoDashboardRevisions: Record<string, DashboardDocument[]> = {};
const DEMO_AUTOSAVE_WINDOW_MS = 10 * 60 * 1000;
function demoAutosaveRevisionOpen(id: string) {
  const list = demoDashboardRevisions[id] ?? [];
  const latest = list.at(-1);
  return list.length > 1 && latest !== undefined && Date.now() - Date.parse(latest.updatedAt) < DEMO_AUTOSAVE_WINDOW_MS;
}
function recordDemoRevision(d: DashboardDocument) {
  demoDashboardRevisions[d.id] = [...(demoDashboardRevisions[d.id] ?? []), structuredClone(d)];
}
let committedDemoDashboards: DashboardDocument[] = [];
let committedDemoRevisions: Record<string, DashboardDocument[]> = {};
let demoDashboardsLoaded = false;
function loadDemoDashboards() {
  if (demoDashboardsLoaded || typeof window === "undefined") return;
  demoDashboardsLoaded = true;
  try {
    const stored = window.localStorage.getItem("goldys-demo-dashboards-v1");
    if (stored) {
      const parsed = JSON.parse(stored);
      const result = dashboardSchema.array().safeParse(parsed.dashboards ?? parsed);
      if (result.success) savedDashboards = result.data;
      const revisions = dashboardSchema.array().array().safeParse(parsed.revisions);
      if (revisions.success) demoDashboardRevisions = Object.fromEntries(revisions.data.filter(r=>r.length).map(r=>[r[0].id,r]));
    }
  } catch {  }
  for (const d of savedDashboards) if (!demoDashboardRevisions[d.id]?.length) demoDashboardRevisions[d.id] = [structuredClone(d)];
  committedDemoDashboards = structuredClone(savedDashboards);
  committedDemoRevisions = structuredClone(demoDashboardRevisions);
}
function persistDemoDashboards() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem("goldys-demo-dashboards-v1", JSON.stringify({dashboards:savedDashboards,revisions:Object.values(demoDashboardRevisions)}));
    committedDemoDashboards = structuredClone(savedDashboards);
    committedDemoRevisions = structuredClone(demoDashboardRevisions);
  }
  catch {
    savedDashboards = structuredClone(committedDemoDashboards);
    demoDashboardRevisions = structuredClone(committedDemoRevisions);
    throw new ApiError("VALIDATION_FAILED", "Demo changes could not be saved in this browser. Free some storage and retry."); }
}

const emptyFilters = (): DashboardFilters => ({ dateRange: null, comparison: null, dimensions: [] });

function demoWidgetSpec(w: SavedWidget, filters: DashboardFilters): WidgetSpec {
  const title = w.queries.map(q => q.metric.replaceAll(/[._]/g, " ")).join(" + ") || "Saved report";
  const base = {schemaVersion: 2 as const, id: w.id, title, description: "Illustrative demo data"};
  const samples: Record<string, number | null> = {"sales.net": 21840, "sales.gross": 24024, "reservations.covers": 320, "labour.cost": null, "inventory.purchases": 4100, "inventory.wastage": 0};
  const value = (metric: string) => samples[metric] ?? null;
  if (w.renderType === "stat") return {...base,type:"stat",value:value(w.queries[0]?.metric),format:w.queries[0]?.metric.startsWith("sales.") ? "currency" : "number",hint:"Demo only; missing inputs remain missing."};
  if (w.renderType === "query" || w.renderType === "table") return {...base,type:"table",columns:[{key:"metric",label:"Measure"},{key:"value",label:"Demo value",format:"number"}],rows:w.queries.map(q=>({metric:q.metric,value:value(q.metric)}))};
  if (w.renderType === "ranked-list") return {...base,type:"ranked-list",items:[]};
  return {...base,type:w.renderType === "bar-chart" ? "bar-chart" : "time-series",series:w.queries.map(q=>({key:q.metric,label:q.metric,points:[{x:filters.dateRange?.from ?? q.range.from,y:value(q.metric)},{x:filters.dateRange?.to ?? q.range.to,y:value(q.metric)}]})),yFormat:w.queries[0]?.metric.startsWith("sales.") ? "currency" : "number"};
}

function demoQuery(metric: string): MetricQuery {
  const today = new Date();
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 6))
    .toISOString()
    .slice(0, 10);
  const to = today.toISOString().slice(0, 10);
  return {
    metric,
    range: { from, to, calendar: "CALENDAR" },
    grain: "DAY",
    dimensions: [],
    comparison: null,
  };
}

function demoTsWidget(id: string, metric: string): SavedWidget {
  return { id, renderType: "time-series", queries: [demoQuery(metric)], layout: { w: 6, h: 2 } };
}

function demoTableWidget(id: string, metrics: string[]): SavedWidget {
  return { id, renderType: "table", queries: metrics.map(demoQuery), layout: { w: 12, h: 2 } };
}

const demoDashboardMetrics: DashboardMetric[] = [
  { id: "deleted_sales.amount", name: "Deleted sales", definition: "Resolved deleted-order amount incl. GST", unit: "AUD", sourceDomain: "resolved_deleted_sale_day", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "inventory.food_cost_percent", name: "Food cost % (unavailable)", definition: "Withdrawn: invoice purchases do not establish COGS", unit: "%", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "inventory.purchases", name: "Invoice purchases", definition: "Invoiced purchases; not consumed cost or inventory valuation", unit: "AUD", sourceDomain: "resolved_inventory_day", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "inventory.stock_on_hand", name: "Closing stock", definition: "Resolved stock-on-hand", unit: "AUD", sourceDomain: "resolved_inventory_day", dimensions: [], grains: ["DAY"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "inventory.wastage", name: "Wastage", definition: "Resolved wastage", unit: "AUD", sourceDomain: "resolved_inventory_day", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "labour.actual_hours", name: "Actual hours", definition: "Resolved actual hours", unit: "hours", sourceDomain: "resolved_labour_day", dimensions: ["DEPARTMENT"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: "labour.hours" },
  { id: "labour.boh_percent", name: "BOH labour cost %", definition: "BOH labour.cost ÷ sales.gross", unit: "%", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "labour.cost", name: "Labour cost (wages only)", definition: "Reported wage cost; excludes super and other employment costs pending source confirmation", unit: "AUD", sourceDomain: "resolved_labour_day", dimensions: ["DEPARTMENT"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "labour.cost_per_cover", name: "Cost per cover", definition: "labour.cost ÷ reservations.covers", unit: "AUD/cover", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "labour.foh_percent", name: "FOH labour cost %", definition: "FOH labour.cost ÷ sales.gross", unit: "%", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "labour.hours_per_cover", name: "Hours per cover", definition: "labour.actual_hours ÷ reservations.covers", unit: "hours/cover", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: "labour.hours" },
  { id: "labour.hours_variance", name: "Hours variance", definition: "labour.scheduled_hours − labour.actual_hours", unit: "hours", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: "labour.hours" },
  { id: "labour.scheduled_hours", name: "Scheduled hours", definition: "Resolved scheduled hours", unit: "hours", sourceDomain: "resolved_labour_day", dimensions: ["DEPARTMENT"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: "labour.hours" },
  { id: "payments.amount", name: "Payments taken", definition: "Resolved payment amount across all tenders", unit: "AUD", sourceDomain: "resolved_payment_day", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "payments.tip", name: "Tips", definition: "Resolved tip amount across all tenders", unit: "AUD", sourceDomain: "resolved_payment_day", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "product.sales_amount", name: "Product sales amount", definition: "Resolved product amount", unit: "AUD", sourceDomain: "resolved_product_sales", dimensions: ["PRODUCT"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "product.sales_quantity", name: "Product sales quantity", definition: "Resolved product quantity", unit: "units", sourceDomain: "resolved_product_sales", dimensions: ["PRODUCT"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "product.top_sellers", name: "Top sellers", definition: "ranked product list by summed resolved amount", unit: "list", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["ranked-list"], deniedResource: null },
  { id: "reservations.attended", name: "Attended parties", definition: "Declared attended reservation parties, not verified individual people", unit: "count", sourceDomain: "resolved_reservation_day", dimensions: ["SERVICE_PERIOD"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.avg_party_size", name: "Average party size", definition: "covers ÷ attended", unit: "ratio", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.booked_covers", name: "Booked covers", definition: "Resolved booked covers (party size excluding cancelled and walk-ins)", unit: "count", sourceDomain: "resolved_reservation_day", dimensions: ["SERVICE_PERIOD"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.booking_to_cover_conversion", name: "Booking-to-cover conversion", definition: "attended ÷ bookings", unit: "%", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.bookings", name: "Bookings", definition: "Resolved bookings", unit: "count", sourceDomain: "resolved_reservation_day", dimensions: ["SERVICE_PERIOD"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.covers", name: "Attendance proxy", definition: "Stated party size of attended reservations; actual arrivals are rarely updated", unit: "count", sourceDomain: "resolved_reservation_day", dimensions: ["SERVICE_PERIOD"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.expected_bookings", name: "Expected bookings", definition: "Bookings excluding cancellations and walk-ins", unit: "count", sourceDomain: "resolved_reservation_day", dimensions: ["SERVICE_PERIOD"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.no_show_rate", name: "No-show rate", definition: "declared no_shows ÷ expected_bookings (excluding cancellations and walk-ins)", unit: "%", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.no_show_share_all_bookings", name: "No-shows as share of all bookings", definition: "declared no_shows ÷ all bookings (including cancellations and walk-ins)", unit: "%", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "reservations.no_shows", name: "No-shows", definition: "Resolved no-shows", unit: "count", sourceDomain: "resolved_reservation_day", dimensions: ["SERVICE_PERIOD"], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sale_items.amount", name: "Items sold amount", definition: "Resolved line-item amount incl. GST", unit: "AUD", sourceDomain: "resolved_sale_item_day", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sale_items.quantity", name: "Items sold quantity", definition: "Resolved line-item quantity", unit: "units", sourceDomain: "resolved_sale_item_day", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sales.average_spend_per_cover", name: "Average spend per cover", definition: "sales.gross ÷ reservations.covers", unit: "AUD", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sales.bev", name: "Beverage sales", definition: "Reviewed ex-GST beverage sales; 95% absolute eligible classification coverage required", unit: "AUD", sourceDomain: "resolved_reporting_sales", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sales.food", name: "Food sales", definition: "Resolved food sales with reviewed effective mappings and observed ex-GST basis", unit: "AUD", sourceDomain: "resolved_reporting_sales", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sales.food_share", name: "Food share", definition: "sales.food ÷ sales.net", unit: "%", sourceDomain: "derived", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sales.gross", name: "Gross sales", definition: "Resolved gross sales incl. GST", unit: "AUD", sourceDomain: "resolved_daily_sales", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sales.gst", name: "GST", definition: "Resolved GST", unit: "AUD", sourceDomain: "resolved_daily_sales", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
  { id: "sales.net", name: "Net sales", definition: "Resolved net sales = gross − GST", unit: "AUD", sourceDomain: "resolved_daily_sales", dimensions: [], grains: ["DAY", "WEEK", "MONTH", "TOTAL"], renderTypes: ["stat", "time-series", "bar-chart", "table"], deniedResource: null },
];

const demoTemplates: DashboardTemplate[] = [
  {
    id: "daily",
    name: "Daily Management",
    description: "Today's sales, covers, labour and conflicts.",
    widgets: [
      demoTsWidget("w1", "sales.gross"),
      demoTsWidget("w2", "reservations.covers"),
      demoTsWidget("w3", "labour.cost"),
    ],
  },
  {
    id: "weekly-foh",
    name: "Weekly — Front of House",
    description: "Covers and reservations for the week.",
    widgets: [demoTsWidget("w1", "reservations.covers")],
  },
  {
    id: "sales",
    name: "Sales Performance",
    description: "Gross and net sales trend.",
    widgets: [demoTsWidget("w1", "sales.gross"), demoTsWidget("w2", "sales.net")],
  },
  {
    id: "labour",
    name: "Labour",
    description: "Scheduled/actual hours, cost and variance.",
    widgets: [
      demoTableWidget("w1", [
        "labour.scheduled_hours",
        "labour.actual_hours",
        "labour.cost",
        "labour.hours_variance",
      ]),
    ],
  },
];

function demoCovers(from: string, to: string): DailyCovers[] {
  const out: DailyCovers[] = [];
  const end = new Date(`${to}T00:00:00Z`);
  for (let d = new Date(`${from}T00:00:00Z`); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    const base = dow === 5 || dow === 6 ? 340 : dow === 0 ? 290 : 210;
    const date = d.toISOString().slice(0, 10);
    out.push({
      date,
      covers: base + ((d.getUTCDate() * 37) % 45),
      authoritativeSource: "OPENTABLE",
      hasConflict: d.getUTCDate() % 11 === 0,
    });
  }
  return out.reverse();
}

function demoProvenance(metricId: string, date: string): Provenance {
  const day = Number(date.slice(-2)) || 1;
  const base = metricId.startsWith("reservations") ? 300 + day : 10000 + day * 137.25;
  const conflict = day % 2 === 1;
  const primary = { sourceSystem: "LIGHTSPEED", value: base, recordedAt: `${date}T23:40:00Z` };
  const secondary = {
    sourceSystem: "CTB",
    value: conflict ? Math.round((base - 42.5) * 100) / 100 : base,
    recordedAt: `${date}T23:55:00Z`,
  };
  return {
    metric: metricId,
    date,
    resolvedValue: base,
    trust: {
      state: conflict ? "RESOLVED_BY_RULE" : "VERIFIED",
      freshness: "FRESH",
      authoritativeSource: "LIGHTSPEED",
      resolvedAt: `${date}T23:59:00Z`,
      lastIngestionAt: `${date}T23:55:00Z`,
      threshold: "PT48H",
    },
    sources: [primary, secondary],
    resolution: conflict
      ? { kind: "rule", source: "LIGHTSPEED", reason: "priority", actor: "owner@goldys.example", at: `${date}T23:59:00Z` }
      : { kind: "agreed", source: "LIGHTSPEED", reason: "sources agree within tolerance", actor: null, at: `${date}T23:59:00Z` },
    rawRecordIds: ["raw-2", "raw-1"],
  };
}

const demoReportingMappings: import("./types").ReportingMapping[] = [];

function validatedDemoSort(sort: RecordReadOptions["sort"], fields: readonly string[], fallback: string) {
  if (sort && (!fields.includes(sort.field) || !["asc", "desc"].includes(sort.direction))) throw new ApiError("VALIDATION_FAILED", "Unsupported sort");
  return sort ?? { field: fallback, direction: "desc" as const };
}
const numericSortFields = new Set(["totalSales", "gst", "net", "totalAmount", "amount", "tip", "surcharge", "tendered", "paymentCount", "totalIncTax", "totalExTax", "totalTax", "totalCost", "quantitySold", "soldPriceIncTax", "costIncTax"]);
function recordSortValue(row: object, field: string): unknown {
  const values = row as Record<string, unknown>;
  const value = values[field === "pdf" ? "hasPdf" : field];
  return value != null && numericSortFields.has(field) ? Number(value) : value;
}

const rankingDemoObservations = [
  { date: "2026-11-30", key: "1", name: "Chicken schnitzel", units: 10, gross: 110, tax: 10 },
  { date: "2026-12-01", key: "1", name: "Chicken schnitzel", units: 5, gross: 55, tax: 5 },
  { date: "2026-12-01", key: "2", name: "No sauce", units: 20, gross: 0, tax: 0 },
  { date: "2026-12-02", key: "2", name: "No sauce", units: 4, gross: 0, tax: 0 },
  { date: "2026-12-02", key: "3", name: "Return", units: -2, gross: -50, tax: -4.55 },
  { date: "2026-12-01", key: "4", name: "Unknown amount", units: null, gross: null, tax: null },
];
export function demoSourceProductRankings(selection: import("./types").ProductRankingSelection, all = false): import("./types").SourceProductRanking {
  const selected = rankingDemoObservations.filter(row => row.date >= selection.from && row.date <= selection.to
    && (!selection.name || row.name.toLowerCase().includes(selection.name.trim().toLowerCase())));
  const netSupported = selected.length > 0 && selected.every(row => row.gross !== null && row.tax !== null && row.units !== null
    && row.gross*row.units>=0 && row.gross*row.tax>=0 && Math.abs(row.tax)<=Math.abs(row.gross));
  const grouped = new Map<string, { identity:string; name:string; signedUnits:number|null; revenue:number|null; dates:Set<string>; observations:number }>();
  for (const row of selected) {
    const revenue = row.gross === null ? null : netSupported ? row.gross - (row.tax ?? 0) : row.gross;
    const previous = grouped.get(row.key);
    if (!previous) grouped.set(row.key,{identity:`${selection.source}:demo:${row.key}`,name:row.name,signedUnits:row.units,revenue,dates:new Set([row.date]),observations:1});
    else {
      previous.signedUnits = previous.signedUnits === null || row.units === null ? null : previous.signedUnits+row.units;
      previous.revenue = previous.revenue === null || revenue === null ? null : previous.revenue+revenue;
      previous.dates.add(row.date); previous.observations++;
    }
  }
  const matches = [...grouped.values()].map(({dates,...row})=>({...row,revenue:row.revenue === null ? null : Math.round(row.revenue*100)/100,observedDays:dates.size}));
  matches.sort((a,b) => {
    const x = selection.order === "SIGNED_UNITS" ? a.signedUnits : a.revenue;
    const y = selection.order === "SIGNED_UNITS" ? b.signedUnits : b.revenue;
    return x === null ? y === null ? a.identity.localeCompare(b.identity) : 1 : y === null ? -1 : y-x || a.identity.localeCompare(b.identity);
  });
  return { selection, generatedAt: new Date().toISOString(), basis: netSupported ? "NET_REVENUE" : "GROSS_REVENUE", items: all ? matches : matches.slice(selection.page*selection.limit,(selection.page+1)*selection.limit),
    matchingGroups: matches.length, allGroups: all, observedDays:new Set(selected.map(row=>row.date)).size,
    notices: [`Source: ${selection.source}; dated demo observations only. Ranked by ${selection.order}.`,
      netSupported ? "Net revenue is supported for every selected demo observation." : "Tax is unsupported for one or more selected demo observations, or no observations exist; the ranking uses gross revenue throughout.",
      "Full-period coverage is unverified; partial history can change rank. An absent product is not zero sales. Signed returns and modifiers remain included separately."] };
}
