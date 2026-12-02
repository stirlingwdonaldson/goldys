import type { RecordReadOptions } from "@/lib/record-sort";
import type { WorkspaceApi } from "./workspace";
import type { CustomLogic, ResolutionRule, RuleStrategy } from "@/lib/rule-logic";

export type { CustomLogic, ResolutionRule, RuleStrategy };

/** The validated staff profile for the current Spring session. */
export type { CurrentUser } from "./auth-schema";

/** `GET /api/health` response body. */
export interface HealthResponse {
  status: string;
}

/** The one envelope every API error uses (mirrors the backend's `ApiErrorResponse`). */
export interface ApiErrorResponse {
  code: string;
  message: string;
  correlationId?: string;
  fields?: Record<string, string>;
}

/** A source's value for a field. `value: null` means the source has no data. */
export interface SourceValue {
  source: string;
  value: string | null;
}

export type ExceptionStatus = "conflict" | "missing";

export interface ReconciliationException {
  id: string;
  recordId: string;
  entity: string;
  field: string;
  sources: SourceValue[];
  status: ExceptionStatus;
}

export interface ReconciliationField {
  name: string;
  label: string;
  sources: SourceValue[];
  overridden: boolean;
  authoritativeSource?: string;
  /** Why an override was chosen: the reason/actor/timestamp recorded when it was saved. */
  overrideReason?: string | null;
  overrideActor?: string | null;
  overrideAt?: string | null;
}

export interface ReconciliationRecord {
  id: string;
  entity: string;
  entityType: string;
  fields: ReconciliationField[];
}

export type ConnectorRunStatus =
  | "success"
  | "partial"
  | "failed"
  | "no_new_data"
  | "running"
  | "never_run";

/** One day of connector-run activity for the dashboard trend. */
export interface ActivityPoint {
  /** UTC day in ISO-8601 (YYYY-MM-DD). */
  date: string;
  /** Runs that completed SUCCESS or NO_NEW_DATA. */
  clean: number;
  /** Runs that completed FAILED or PARTIAL. */
  failed: number;
}

export interface ConnectorStatus {
  source: string;
  connectorName: string;
  lastRunAt: string | null;
  status: ConnectorRunStatus;
  failureCount: number;
  /** Latest run's failure; null when the latest run had no failure. `message` is nullable. */
  failure?: { type: string; message: string | null; at: string; stackTrace?: string | null } | null;
  /** True when the source has a pull connector (i.e. "Run now" applies). */
  runnable: boolean;
}

/** Assisted OpenTable sign-in state (`OpenTableSessionApplicationService.SessionState`). */
export type OpenTableSessionStateName =
  | "DISCONNECTED"
  | "LOGIN_REQUIRED"
  | "SYNCING"
  | "DONE"
  | "FAILED";

/** INCREMENTAL: recent + upcoming reservations, last 120 days of reviews. FULL: all history. */
export type OpenTableSyncMode = "INCREMENTAL" | "FULL";

export interface OpenTableSessionState {
  state: OpenTableSessionStateName;
  mode: OpenTableSyncMode;
  /** The sync run's terminal status (SUCCESS, PARTIAL, …) once known. */
  runStatus: string | null;
  /** A short operator message; never page content. */
  detail: string | null;
  at: string;
}

/** One live-view frame. `width`/`height` are the remote page's CSS viewport. */
export interface OpenTableFrame {
  jpegBase64: string;
  width: number;
  height: number;
}

/**
 * One input event for the remote browser, in the remote page's CSS pixels. Printable
 * characters and pastes go as `text`; `key` is limited server-side to editing keys.
 * These carry what the owner types (their OpenTable password): never log them.
 */
export type OpenTableInput =
  | {
      type: "mouse";
      action: "down" | "up" | "move";
      x: number;
      y: number;
      button?: "none" | "left" | "middle" | "right";
      clickCount?: number;
    }
  | { type: "wheel"; x: number; y: number; deltaX: number; deltaY: number }
  | { type: "key"; action: "down" | "up"; key: string; modifiers?: number }
  | { type: "text"; text: string };

export interface OpenTableSessionHandlers {
  onState(state: OpenTableSessionState): void;
  onFrame(frame: OpenTableFrame): void;
  /** The stream ended (another viewer took over, the session ended, or the connection dropped). */
  onClosed(): void;
}

/** One daily-sales total for a (date, source) pair. */
export interface DailySales {
  date: string;
  source: string;
  totalSales: number | string;
  gst: number | string;
  net: number | string;
}

/** One date's resolved reservation summary. Ratios are null when their denominator is zero. */
export interface ReservationSummary {
  date: string;
  bookings: number;
  attended: number;
  covers: number;
  cancelled: number;
  noShows: number;
  walkIns: number;
  avgPartySize: number | null;
  noShowRate: number | null;
  bookingToCoverConversion: number | null;
}

/** One day's resolved covers (mirrors `semantic.CoversMetric`). */
export interface DailyCovers {
  date: string;
  covers: number;
  authoritativeSource: string | null;
  hasConflict: boolean;
}

/**
 * Period totals for the Staff & Labor screen (mirrors `LabourReportingService.LabourSummary`).
 * Every figure is null when nothing resolved for the period — never a fabricated zero. The
 * department percentages are fractions (0.28 = 28%) of gross sales.
 */
export interface LabourDay {
  date: string;
  department: string;
  scheduledHours: number | null;
  actualHours: number | null;
  scheduledCost: number | null;
  actualCost: number | null;
  authoritativeSource: string;
  hasConflict: boolean;
}

export interface LabourSummary {
  from: string;
  to: string;
  scheduledHours: number | null;
  actualHours: number | null;
  labourCost: number | null;
  variance: number | null;
  hoursPerCover: number | null;
  labourCostPerCover: number | null;
  fohLabourCostPercent: number | null;
  bohLabourCostPercent: number | null;
  notices?: string[];
  days?: LabourDay[];
}

/**
 * Period totals for the Kitchen screen (mirrors `InventoryReportingService.InventorySummary`).
 * `foodCostPercent` is purchases ÷ gross sales as a fraction; null when either side is missing.
 */
export interface InventorySummary {
  from: string;
  to: string;
  purchases: number | null;
  wastage: number | null;
  /** Withdrawn until consumed cost/valuation evidence is available. */
  foodCostPercent: number | null;
  notices?: string[];
}

/** Blended unit cost for one unit-of-measure over a period (mirrors `semantic.UomUnitCost`). */
export interface UomUnitCost {
  uom: string | null;
  lineTotal: number;
  quantity: number | null;
  unitCost: number | null;
}

/** Purchases and WET grouped by supplier over a period (mirrors `semantic.SupplierCogs`). */
export interface SupplierCogs {
  wetLineCount?: number;
  wetApplicability?: "APPLICABLE" | "NOT_APPLICABLE" | "UNKNOWN";
  wetLines?: { invoiceId: string | null; invoiceNumber: string | null; product: string; applicability: "APPLICABLE" | "NOT_APPLICABLE" | "UNKNOWN"; amount: number | string | null }[];
  supplierId?: string | null;
  invoicesWithoutLines?: number;
  notices?: string[];
  supplier: string;
  lineTotal: number | null;
  wetAmount: number | null;
}

/** Line-level inventory enrichment breakdown for the Kitchen screen. */
export interface InventoryLineBreakdown {
  from: string;
  to: string;
  unitCostByUom: UomUnitCost[];
  cogsBySupplier: SupplierCogs[];
}

/** One node of a network graph (mirrors `semantic.NetworkNodeDto`). */
export interface NetworkNodeDto {
  id: string;
  /** `source`, `domain`, `metric`, `derived-metric`, `dashboard`, `permission` or `product`. */
  kind: string;
  label: string;
  subtitle: string | null;
  /** `ok`, `warn`, `fail`, `missing`, `info` or `neutral`. */
  tone: string;
  size: number;
  group: string | null;
  href: string | null;
}

/** One undirected edge of a network graph (mirrors `semantic.NetworkEdgeDto`). */
export interface NetworkEdgeDto {
  source: string;
  target: string;
  weight: number;
  label: string | null;
}

/** The platform map (`GET /api/platform-map`, mirrors `semantic.NetworkGraphDto`). */
export interface NetworkGraphDto {
  nodes: NetworkNodeDto[];
  edges: NetworkEdgeDto[];
}

/** One supplier in the invoice node graph (mirrors `semantic.SupplierGraphNode`). */
export interface SupplierGraphNode {
  supplierId?: string | null;
  invoicesWithoutLines?: number;
  notices?: string[];
  name: string;
  invoiceCount: number;
  totalSpend: number | null;
}

/** One invoice header in the invoice node graph (mirrors `semantic.InvoiceGraphNode`). */
export interface InvoiceGraphNode {
  invoiceId?: string | null;
  amountExTax?: number | null;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number | null;
  purchaseNumber: string | null;
  pdfFilename: string | null;
}

/** One invoice line in the invoice node graph (mirrors `semantic.LineGraphNode`). */
export interface LineGraphNode {
  productNameKey: string;
  stockCode: string | null;
  quantity: number | null;
  unitCost: number | null;
  lineTotal: number;
  uom: string | null;
  /** PDF-parsed tax treatment; absent/null when the PDF didn't print it. */
  lineTotalIncTax?: number | null;
  lineGstAmount?: number | null;
  lineTaxRate?: number | null;
  incGst?: boolean | null;
}

/**
 * One current invoice header for the browse list (mirrors the backend
 * `InvoiceReportingService.InvoiceSummary`). `invoiceDate` is an ISO date string; the other
 * nullable fields stay `| null` and are never defaulted.
 */
export interface InvoiceSummary {
  invoiceId?: string | null;
  supplierId?: string | null;
  pdfStatus?: "AVAILABLE" | "NOT_LINKED" | "UNRESOLVED";
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  totalAmount: number | null;
  purchaseNumber: string | null;
  hasPdf: boolean;
}

/** One invoice header plus its line graph nodes (mirrors the backend `InvoiceDetail`). */
export interface InvoiceDocument { documentId: string; filename: string | null; linkedAt: string; }

export interface InvoiceDetail extends InvoiceSummary {
  canReadDocuments?: boolean;
  numberAmbiguous?: boolean;
  lineSubtotal?: number | null;
  headerDifference?: number | null;
  notices?: string[];
  /** The invoice's ex-tax goods total, against which line totals are reconciled. */
  amountExTax: number | null;
  gstAmount: number | null;
  freightAmount: number | null;
  lines: LineGraphNode[];
}

/** Browse-list filters; an absent field means "any". */
export interface InvoiceFilter {
  supplier?: string;
  from?: string;
  to?: string;
}

/**
 * The latest trading date's resolved total, or nulls when there is no data yet or the latest
 * date is still unresolved. `total: null` with a non-null `date` means "needs a decision".
 */
export interface LatestSales {
  date: string | null;
  total: number | null;
  authoritativeSource: string | null;
}

/** Per-dish costing: CTB recipe cost vs Lightspeed price/cost (mirrors backend `RecipeCosting`). */
export interface RecipeCosting {
  /** Explicit CTB folder identity; unavailable for legacy-only observations. */
  folderId?: number | null;
  capturedAt?: string | null;
  costSource?: string;
  coverage?: string;
  stale?: boolean;
  recipeId: number;
  name: string | null;
  folder: string | null;
  portionSize: string | null;
  costPerPortion: number | null;
  actualCost: number | null;
  costGap: number | null;
  menuPrice: number | null;
  margin: number | null;
  gpPercent: number | null;
  /** "ON_MENU" | "OFF_MENU" | "UNKNOWN" — the recipe's current menu status. */
  menuState: string;
  /** "CURRENT" | "HISTORICAL" | "NONE" — where the effective menu price came from. */
  priceSource: string;
  lastSoldPrice: number | null;
  lastSoldCost: number | null;
  lastSoldDate: string | null;
}

/**
 * One recipe's resolved ingredient line (mirrors backend `RecipeIngredient`). `lineRecipeName` is
 * the recipe the line belongs to (the parent for main lines, a sub-recipe for sub-recipe lines).
 * Quantity and cost are null when CTB sent nothing parseable — never a fabricated zero.
 */
export interface RecipeIngredient {
  parentRecipeId: number;
  lineRecipeId: number | null;
  lineRecipeName: string | null;
  isSubRecipe: boolean | null;
  recipeDetailId: number;
  stockId: number | null;
  stockCode: string | null;
  stockDescription: string | null;
  portionWeight: number | null;
  unitOfMeasurement: string | null;
  costPerQty: number | null;
  costPerUnit: number | null;
  supplierName: string | null;
  stockUomShortname: string | null;
  stockUsable: number | null;
  stockWastage: number | null;
  isBrokenLink: boolean | null;
}

/** One curated category in the taxonomy (mirrors backend `CategoryNode`). `groupName` is null for flat (top-level) categories. */
export interface CategoryNode {
  description?: string | null;
  id: string;
  name: string;
  groupName: string | null;
  productCount: number;
}

/**
 * One node of the agglomerative dendrogram for a classification run (mirrors backend
 * `DendrogramNode`). Leaves are products (`productNameKey` set); internal nodes are merges
 * (`productNameKey` null) with a `mergeHeight` and a `size` of leaves beneath them.
 */
export interface DendrogramNode {
  id: string;
  parentId: string | null;
  isLeaf: boolean;
  productNameKey: string | null;
  mergeHeight: number;
  size: number;
}

/**
 * One product's position in the 2-D embedding projection of the latest run (mirrors backend
 * `ProductPoint`). `categoryId` and `confidence` are null while the product is unassigned.
 */
export interface ProductPoint {
  productNameKey: string;
  x: number;
  y: number;
  categoryId: string | null;
  confidence: number | null;
}

/**
 * A product→category assignment as surfaced to the UI (mirrors backend `AssignmentView`).
 * `categoryId`/`categoryName`/`groupName`/`confidence`/`source` are null when unassigned.
 */
export interface AssignmentRow {
  productNameKey: string;
  categoryId: string | null;
  categoryName: string | null;
  groupName: string | null;
  confidence: number | null;
  source: string | null;
  status: string;
}

/** Body for `POST /api/products/categories/categories` (mirrors the controller's `CreateCategoryRequest`). */
export interface CreateCategoryInput {
  name: string;
  groupName?: string | null;
  displayOrder: number;
  description?: string | null;
}

/** Body for `PATCH /api/products/categories/categories/{id}`. A field left null is left unchanged. */
export interface UpdateCategoryInput {
  description?: string | null;
  name?: string | null;
  groupName?: string | null;
}

/** What a classification run does (mirrors the backend `ClassificationRunKind`). */
export type ClassificationRunKind = "CLUSTER" | "ASSIGN" | "FULL";

/** Lifecycle of a persisted classification run (mirrors `ClassificationRunStatus`). */
export type ClassificationRunStatus = "RUNNING" | "SUCCEEDED" | "FAILED" | "PARTIAL";

/**
 * The public shape of a classification run (mirrors `semantic.ClassificationRunView`). `kind` and
 * `status` are the enum names; `productCount`/`finishedAt` are null while a run is in flight and
 * `errorMessage` is null unless it failed or partially completed.
 */
export interface ClassificationPreview {
  runId: string;
  contextSnapshot: string | null;
  proposalSnapshot: string | null;
  namingSnapshot: string | null;
}

export interface ClassificationRun {
  id: string;
  kind: ClassificationRunKind;
  status: ClassificationRunStatus;
  productCount: number | null;
  /** ISO-8601 instant. */
  startedAt: string;
  /** ISO-8601 instant; null while running. */
  finishedAt: string | null;
  errorMessage: string | null;
}

/**
 * One taxonomy suggestion awaiting review (mirrors `semantic.CategorySuggestionView`). `runId` is
 * null for staff-added suggestions; `groupName`/`hint` are null when absent.
 */
export interface CategorySuggestion {
  id: string;
  runId: string | null;
  name: string;
  groupName: string | null;
  displayOrder: number;
  hint: string | null;
}

/** One invoice-ingestion anomaly, read-only (mirrors the backend `InvoiceIngestFlagView`). */
export interface InvoiceIngestFlag {
  flagType: string;
  invoiceNumber: string | null;
  pdfFilename: string | null;
  stockCode: string | null;
  detail: string | null;
  occurredAt: string;
}

export interface DashboardSummary {
  ingestionCompleteness: number | null;
  openConflicts: number;
  timeToDetectFailure: string | null;
  overrideUsage: { count: number; period: string } | null;
}

/** The dashboard's whole initial render, fetched in one request. */
export interface DashboardBootstrap {
  summary: DashboardSummary;
  latestSales: LatestSales;
  salesTrend: SalesTrendResult;
  activity: ActivityPoint[];
  topSellers: TopSellersResult;
  coversToday: CoversToday;
  foodCost: FoodCost;
}

/** Today's resolved reservation figures. Each is null when there is no data yet. */
export interface CoversToday {
  covers: number | null;
  bookings: number | null;
  noShows: number | null;
}

/** Food-cost over the trailing window. `foodCostPercent` is a ratio (e.g. 0.3125). */
export interface FoodCost {
  foodCostPercent: number | null;
  purchases: number | null;
  wastage: number | null;
}

/** A top-selling product over a recent window. `quantitySold`/`amount` are null when unresolved. */
export interface TopSeller {
  name: string;
  quantitySold: number | string | null;
  amount: number | string | null;
  hasConflict: boolean;
}

/** One day of resolved daily sales for the dashboard trend. */
export interface MetricCoverage {
  from: string;
  to: string;
  observedDates: string[];
  unresolvedDates: string[];
  absentDates: string[];
  expectedTradingPopulationKnown: boolean;
}

export interface SalesTrendResult {
  points: SalesTrendPoint[];
  notices: string[];
  provenance: MetricResultProvenance;
}

export interface TopSellersResult {
  items: TopSeller[];
  notices: string[];
  coverage: MetricCoverage;
}

export interface SalesTrendPoint {
  date: string;
  total: number | string | null;
}

export interface SaveOverrideInput {
  recordId: string;
  field: string;
  source: string;
  reason?: string;
}

export interface OverrideResult {
  ok: true;
  recordId: string;
  field: string;
}

export interface ProductOverrideInput {
  date: string;
  product: string;
  source: string;
  reason?: string;
}

export interface SaveResolutionRuleInput {
  id?: string; // present when editing an existing rule
  entityType: string;
  fieldKey: string;
  strategy: RuleStrategy;
  sourcePriority?: string[];
  customLogic?: CustomLogic;
}

export type RecomputeState = "idle" | "recomputing" | "complete" | "failed";

export interface RecomputeStatus {
  state: RecomputeState;
  lastChangedAt: string | null;
}

export interface RuleAuditEntry {
  ruleId: string | null; // null => the rule was deleted
  entityType: string;
  fieldKey: string;
  change: "created" | "updated" | "deleted";
  at: string;
  by: string;
}

/** The combined reconciliation audit change kinds (rule + override). */
export type ReconciliationAuditChange =
  | "created" // rule
  | "updated" // rule
  | "deleted" // rule
  | "set" // override (authoritative source chosen)
  | "removed"; // override (superseded / no longer authoritative)

/** One entry in the combined rule + override audit history (mirrors the backend `AuditEntry`). */
export interface ReconciliationAuditEntry {
  kind: "rule" | "override";
  change: ReconciliationAuditChange;
  entityType: string;
  fieldKey: string;
  source: string | null;
  reason: string | null;
  by: string;
  at: string;
}

/** The bounded semantic query behind a persisted widget. */
export interface MetricQuery {
  metric: string;
  range: { from: string; to: string; calendar: "TRADING" | "CALENDAR" };
  grain: "DAY" | "WEEK" | "MONTH" | "TOTAL";
  dimensions: string[];
  comparison: string | null;
}

/** A generic metric-query result (mirrors the backend sealed `MetricResult`). */
export type MetricResult = TimeSeriesMetricResult | RankedListMetricResult;

/** One bucket's value in a metric series; `status` explains a null value. */
export interface MetricSeriesPoint {
  bucketStart: string;
  value: number | string | null;
  status: MissingDataStatus | null;
}

/** One series of points; `dimensionValue` is null for an ungrouped series. */
export interface MetricSeries {
  dimensionValue: string | null;
  points: MetricSeriesPoint[];
}

/** One row in a ranked-list result (used by `product.top_sellers`). */
export interface MetricRankedItem {
  label: string;
  primary: number | string;
  secondary: number | string | null;
  hasConflict: boolean;
}

/** Provenance for a metric result (mirrors the backend `MetricProvenance` record). */
export interface MetricResultProvenance {
  metric: string;
  definitionVersion: string;
  range: { from: string; to: string; calendar: "TRADING" | "CALENDAR" };
  grain: "DAY" | "WEEK" | "MONTH" | "TOTAL";
  sourceDomain: string;
  dataFreshness: string | null;
  missingPeriods: string[];
  calculationVersion: string;
  coverage?: MetricCoverage | null;
  trust: TrustSummary | null;
}

/** A time-series (or multi-series) metric result. */
export interface TimeSeriesMetricResult {
  metric: string;
  series: MetricSeries[];
  notices: string[];
  provenance: MetricResultProvenance;
}

/** A ranked-list metric result. */
export interface RankedListMetricResult {
  metric: string;
  items: MetricRankedItem[];
  notices: string[];
  provenance: MetricResultProvenance;
}

/** A widget's grid span: width in 12-column units, height in row units. */
export interface WidgetLayout {
  w: number;
  h: number;
}

/** One persisted widget: a bounded set of semantic queries plus a render type and a grid span. */
export interface SavedWidget {
  /** Plain text for heading and explanatory text blocks; never HTML. */
  content?: string | null;
  id: string;
  renderType: string;
  queries: MetricQuery[];
  layout: WidgetLayout;
  /** Set (with renderType "query") for an embedded saved relational query; null for metric widgets. */
  savedQueryId?: string | null;
}

/** Dashboard-level reusable filters merged into each widget's query at render. */
export interface DashboardFilters {
  dateRange: { from: string; to: string; calendar: "TRADING" | "CALENDAR" } | null;
  comparison: string | null;
  dimensions: string[];
}

export type Visibility = "PRIVATE" | "SHARED" | "ORG_WIDE";

/**
 * A dashboard's list entry. `description`/`createdBy`/`pinned`/`visibility` are optional
 * because the live `GET /api/dashboards` summary predates the richer card contract and may
 * not return them yet; the library card renders gracefully when they are absent.
 */
export interface SavedDashboardSummary {
  id: string;
  title: string;
  updatedAt: string;
  description?: string | null;
  createdBy?: string;
  pinned?: boolean;
  visibility?: Visibility;
}

export interface DashboardDocument {
  canEdit?: boolean | null;
  id: string;
  schemaVersion: number;
  title: string;
  description: string | null;
  layout: string;
  widgets: SavedWidget[];
  filters: DashboardFilters;
  visibility: Visibility;
  pinned: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaveDashboardInput {
  title: string;
  description?: string | null;
  layout?: string;
  filters?: DashboardFilters;
  visibility?: Visibility;
  widgets: SavedWidget[];
}

/** One widget's render outcome: a resolved spec, or the metric that denied it. */
export interface RenderedWidget {
  widgetId: string;
  widget: import("@/components/widgets/types").WidgetSpec | null;
  deniedResource: string | null;
  notices?: string[];
  /** Trust + freshness summary for the widget's metric; null when denied or unresolved. */
  trust: TrustSummary | null;
}

/** A named starting-point dashboard built from catalogue metrics. */
export interface DashboardTemplate {
  id: string;
  name: string;
  description: string;
  widgets: SavedWidget[];
}

/** One revision of a saved dashboard. */
export interface DashboardRevisionSummary {
  revision: number;
  createdBy: string;
  createdAt: string;
}

/** A department × seniority role grant for a SHARED dashboard. */
export interface DashboardSharingRole {
  department: { value: string };
  seniority: { value: string };
}

/** Visibility plus the role list that can open a SHARED dashboard. */
export interface DashboardSharing {
  visibility: Visibility;
  roles: DashboardSharingRole[];
}

/** A compact row for the Ask Goldy's conversation list (mirrors `ConversationService.ThreadSummary`). */
export interface ConversationThreadSummary {
  provider?: string | null;
  model?: string | null;
  id: string;
  title: string;
  updatedAt: string;
  /** The tail of the last message, truncated by the backend. Empty string when there is none. */
  lastPreview: string;
}

/** One persisted message in a thread (mirrors the `ConversationMessage` entity's JSON). */
export interface ConversationMessage {
  provider?: string | null;
  model?: string | null;
  id: string;
  threadId: string;
  role: "user" | "assistant";
  content: string;
  toolTrace: import("@/components/ask-goldys/types").TraceEntry[];
  createdAt: string;
}

/** A thread and its full message history, for the owning user (mirrors `ThreadView`). */
export interface ConversationThreadView {
  id: string;
  title: string;
  messages: ConversationMessage[];
}

/** One current payment tender, for the Payments list endpoint (mirrors `semantic.PaymentRow`). */
export interface PaymentRow {
  tradingDate: string;
  saleNumber: string;
  paymentTypeName: string | null;
  paymentTypeCode: string | null;
  paymentSourceType: string | null;
  lspayPaymentMode: string | null;
  clearingAccount: string | null;
  amount: number | string;
  tip: number | string;
  tendered: number | string;
  surcharge: number | string;
  paymentCount: number;
  tipCount: number;
  reconciled: string;
  registerCode: string | null;
  registerName: string | null;
  staffName: string | null;
  staffCode: string | null;
  siteId: string | null;
  customerName: string | null;
}

/** One current deleted order, for the Deleted-sales list endpoint (mirrors `semantic.DeletedSaleRow`). */
export interface DeletedSaleRow {
  tradingDate: string;
  saleNumber: string;
  orderType: string | null;
  note: string | null;
  totalIncTax: number | string;
  totalExTax: number | string;
  totalTax: number | string;
  totalCost: number | string | null;
  openedRegisterName: string | null;
  deletedRegisterName: string | null;
  staffName: string | null;
  deletedByStaffName: string | null;
  tableNumber: string | null;
  siteId: string | null;
  customerName: string | null;
}

/** One current sale line item, for the Sale-items list endpoint (mirrors `semantic.SaleItemRow`). */
export interface SaleAdjustment {
  finalExTax: number | string | null;
  grossIncTax: number | string | null;
  grossExTax: number | string | null;
  amountIncTax: number | string | null;
  amountExTax: number | string | null;
  type: string | null;
  reason: string | null;
  level: string | null;
  promotion: string | null;
}

export interface SaleCosting {
  lines: {
    receiptLineId: string;
    itemName: string | null;
    quantity: number | string | null;
    revenueIncTax: number | string | null;
    revenueExTax: number | string | null;
    recipeId: number | null;
    recipeName: string | null;
    matchMethod: string | null;
    costPerPortion: number | string | null;
    recipeCost: number | string | null;
    costObservedAt: string | null;
    costSource: string | null;
    status: string;
  }[];
  complete: boolean;
  recipeCost: number | string | null;
  grossProfit: number | string | null;
  margin: number | string | null;
  qualification: string;
  recipeCostTaxBasis: "ASSUMED_EX_GST" | "UNVERIFIED";
}

export interface SaleItemRow {
  /** Source-local sale-close bucket, with ten-minute precision. */
  saleClosedTenMinuteTime?: string | null;
  adjustment?: SaleAdjustment | null;
  tradingDate: string;
  saleNumber: string | null;
  siteNumber?: number | null;
  receiptAssociation?: string;
  /** The Lightspeed receipt-line id (the backend's `source_record_ref`). */
  receiptLineId: string;
  itemName: string | null;
  productNumber: string | null;
  sku: string | null;
  categoryName: string | null;
  quantitySold: number | null;
  amount: number | string | null;
  soldPriceIncTax: number | string | null;
  totalTax: number | string | null;
  costIncTax: number | string | null;
  orderType: string | null;
  saleType: string | null;
  staffName: string | null;
  registerName: string | null;
  tableNumber: string | null;
}

/** One date/payment-type's resolved payment mix (mirrors `semantic.PaymentMix`). */
export interface PaymentMix {
  tradingDate: string;
  paymentTypeName: string;
  amount: number | string;
  tip: number | string;
  count: number;
  hasConflict: boolean;
}

/** One date's resolved deleted-sale totals (mirrors `semantic.DeletedSaleDay`). */
export interface DeletedSaleDay {
  tradingDate: string;
  count: number;
  totalIncTax: number | string;
  totalTax: number | string;
  hasConflict: boolean;
}

/** One date/category's resolved sale-item mix (mirrors `semantic.SaleItemMix`). */
export interface SaleItemMix {
  tradingDate: string;
  categoryName: string;
  quantity: number | string;
  amount: number | string;
  hasConflict: boolean;
}

/** Optional filter for the Payments list (from/to are inclusive ISO dates). */
export interface PaymentFilter {
  from?: string;
  to?: string;
  paymentType?: string;
  saleNumber?: string;
}

/** Optional filter for the Deleted-sales list (from/to are inclusive ISO dates). */
export interface DeletedSaleFilter {
  from?: string;
  to?: string;
  saleNumber?: string;
}

/** Optional filter for the Sale-items list (from/to are inclusive ISO dates). */
export interface SaleItemFilter {
  from?: string;
  to?: string;
  category?: string;
  saleNumber?: string;
}

/** Optional filter for the Daily-sales list (from/to are inclusive ISO dates). */
export interface SalesFilter {
  source?: string;
  from?: string;
  to?: string;
}

/** Lifecycle of a TimesFM forecast run (mirrors the backend `ForecastRunStatus`). */
export type ForecastRunStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";

/** One forecastable metric's catalogue metadata (mirrors `application.ForecastMetricDto`). */
export interface ForecastMetric {
  metric: string;
  name: string;
  unit: string;
  sourceDomain: string;
  requiredPermission: string;
}

/** One forecasted day: the median plus the p10/p90 deciles (mirrors `ForecastSeriesPointDto`). */
export interface ForecastSeriesPoint {
  /** Forecast date, YYYY-MM-DD. */
  date: string;
  /** A decile is `null` when the model had no estimate for it (NaN serialised as JSON null). */
  median: number | null;
  p10: number | null;
  p90: number | null;
}

/**
 * One enriched forecast day: the quantiles plus the food/bev split, the seasonal-naive baseline,
 * the booked covers on the book, and the external driver flags known at forecast time. Every field
 * beyond `date` is nullable — a missing decile or a driver whose source was unavailable degrades to
 * `null`, never a failed point (mirrors the enriched `ForecastSeriesPointDto`).
 */
export interface ForecastDayRow extends ForecastSeriesPoint {
  /** Net revenue attributable to food. */
  food: number | null;
  /** Net revenue attributable to beverage. */
  bev: number | null;
  /** The seasonal-naive baseline (mean of the last four same-weekdays). */
  baseline: number | null;
  /** Estimated final covers after maturity adjustment or weekday fallback. */
  bookedCovers: number | null;
  /** Unadjusted reservation snapshot; null for historical runs without this field. */
  observedBookedCovers: number | null;
  publicHoliday: boolean | null;
  publicHolidayEve: boolean | null;
  dayAfterPublicHoliday: boolean | null;
  schoolHoliday: boolean | null;
  uniInSession: boolean | null;
  publicHolidayName: string | null;
  weatherSource: string | null;
  serviceTempMaxC: number | null;
  serviceRainMm: number | null;
}

/**
 * Holdout/CV accuracy for one model: mean-absolute-error, RMSE, MAPE, and the sample size. Every
 * member is nullable: the backend `ForecastDiagnosticsDto` wraps each in `BigDecimal`/`Integer` and
 * a metric block is `null` when that model could not be trained.
 */
export interface ForecastAccuracyMetric {
  mae: number | null;
  rmse: number | null;
  mape: number | null;
  n: number | null;
}

/** One feature's gain-based importance in the net model. Both members are nullable on the wire. */
export interface ForecastImportanceRow {
  feature: string | null;
  importance: number | null;
}

/**
 * One backtest day: actual vs predicted net, the error, and the food/bev split. Every member is
 * nullable — a missing split or a missing baseline degrades to `null`, never a fabricated zero.
 */
export interface BacktestRow {
  /** YYYY-MM-DD. */
  date: string | null;
  /** Weekday name, e.g. "Monday". */
  day: string | null;
  actualNet: number | null;
  predictedNet: number | null;
  error: number | null;
  absPctError: number | null;
  actualFood: number | null;
  predictedFood: number | null;
  actualBev: number | null;
  predictedBev: number | null;
  baselineNet: number | null;
}

/** One weekday's aggregated backtest error. Every member is nullable on the wire. */
export interface WeekdayErrorRow {
  day: string | null;
  n: number | null;
  mae: number | null;
  mape: number | null;
  meanActual: number | null;
  meanPredicted: number | null;
}

/** The walk-forward backtest: per-day rows, weekday error summary, residuals, and worst days. */
export interface ForecastBacktest {
  rows: BacktestRow[] | null;
  byWeekday: WeekdayErrorRow[] | null;
  residualMean: number | null;
  residualStd: number | null;
  worstDays: BacktestRow[] | null;
}

/**
 * The parsed diagnostic payload of a succeeded forecast run (mirrors `ForecastDiagnosticsDto`).
 * The backend DTO is explicit that every field beyond `modelVersion` is nullable (nullable
 * wrappers throughout), so `live.ts`'s unvalidated JSON pass-through may hand `null` for any of
 * them — consumers must null-check. `modelVersion` is the only non-null field.
 */
export interface ForecastDiagnostics {
  modelVersion: string;
  diagnosticModel: string | null;
  validationMethod: string | null;
  trainedRows: number | null;
  reliable: boolean | null;
  warnings: string[] | null;
  features: string[] | null;
  shareFeatures: string[] | null;
  holdoutNetXgboost: ForecastAccuracyMetric | null;
  holdoutNetBaseline: ForecastAccuracyMetric | null;
  holdoutFood: ForecastAccuracyMetric | null;
  holdoutBev: ForecastAccuracyMetric | null;
  cvNetXgboost: ForecastAccuracyMetric | null;
  cvNetBaseline: ForecastAccuracyMetric | null;
  beatsBaseline: boolean | null;
  importance: ForecastImportanceRow[] | null;
  backtest: ForecastBacktest | null;
}

/**
 * The public shape of a forecast run (mirrors `application.ForecastRunDto`). `series` and
 * `diagnostics` are populated only once the run has `SUCCEEDED`; until then they are `null`.
 */
export interface ForecastRun {
  id: string;
  status: ForecastRunStatus;
  targetMetric: string;
  covariates: string[];
  /** YYYY-MM-DD. */
  historyFrom: string;
  /** YYYY-MM-DD. */
  historyTo: string;
  horizonDays: number;
  /** ISO-8601 instant. */
  createdAt: string;
  series: ForecastDayRow[] | null;
  errorMessage: string | null;
  modelVersion: string | null;
  diagnostics: ForecastDiagnostics | null;
  notices?: string[];
}

/** Body for `POST /api/forecasting/runs` (mirrors `application.CreateForecastRequest`). */
export interface CreateForecastInput {
  target: string;
  covariates: string[];
  /** YYYY-MM-DD. */
  historyFrom: string;
  horizonDays: number;
}

/** One forecast date compared against its resolved actual (mirrors `ForecastComparisonPointDto`). */
export interface ForecastComparisonPoint {
  /** YYYY-MM-DD. */
  date: string;
  predictedMedian: number;
  actual: number | null;
}

/** Forecast-versus-actual for a succeeded run (mirrors `application.ForecastComparisonDto`). */
export interface ForecastComparison {
  runId: string;
  mape: number | null;
  mae: number | null;
  points: ForecastComparisonPoint[];
}

/** Headline review metrics over a range (mirrors `semantic.ReviewOverview`). */
export interface ReviewOverview {
  total: number;
  averageRating: number;
  positive: number;
  neutral: number;
  negative: number;
  wouldRecommendPct: number;
}

/** One weekly sentiment bucket; `periodStart` is the inclusive start of the week (ISO date). */
export interface SentimentBucket {
  periodStart: string;
  positive: number;
  neutral: number;
  negative: number;
}

/** One weekly bucket of average rating and % who would recommend (mirrors `semantic.RatingTrendBucket`). */
export interface RatingTrendBucket {
  periodStart: string;
  avgRating: number | null;
  recommendPercent: number | null;
}

/** Mentions and sentiment totals for one review aspect (mirrors `semantic.AspectSentimentSummary`). */
export interface AspectSentimentSummary {
  aspect: string;
  mentions: number;
  positive: number;
  neutral: number;
  negative: number;
}

/** Counts for one star rating (1..5), actual and predicted (mirrors `semantic.RatingBucket`). */
export interface RatingBucket {
  stars: number;
  given: number;
  predicted: number;
}

/** Aggregated review figures for one source system (mirrors `semantic.SourceSummary`). */
export interface SourceSummary {
  source: string;
  total: number;
  averageRating: number;
  positive: number;
  negative: number;
}

/**
 * Per-aspect sentiment in a review read view (mirrors `semantic.AspectSentimentView`).
 * `label` is the sentiment label ("POSITIVE" | "NEUTRAL" | "NEGATIVE").
 */
export interface AspectSentimentView {
  aspect: string;
  label: string;
  confidence: number;
}

/**
 * One resolved review as read by the analytics page (mirrors `semantic.ReviewView`). Nullable
 * fields: `overallRating`, the sub-ratings (`foodRating`, `serviceRating`, `ambienceRating`,
 * `valueRating`), `sentiment`, `predictedRating`, `comment`, `guestName`. `reviewedAt` is an
 * ISO-8601 instant; `sentiment` is "POSITIVE" | "NEUTRAL" | "NEGATIVE" | null.
 */
export interface ReviewView {
  reviewId: string;
  source: string;
  reviewedAt: string;
  overallRating: number | null;
  foodRating: number | null;
  serviceRating: number | null;
  ambienceRating: number | null;
  valueRating: number | null;
  sentiment: string | null;
  sentimentConfidence: number;
  predictedRating: number | null;
  comment: string | null;
  guestName: string | null;
  aspects: AspectSentimentView[];
}

/**
 * Optional filter for the review list (mirrors `semantic.ReviewFilter`); a null/absent field means
 * "no filter". `query` maps to the endpoint's `q` param (free text over comment + guest name).
 */
export interface ReviewFilter {
  from?: string | null;
  to?: string | null;
  source?: string | null;
  sentiment?: string | null;
  aspect?: string | null;
  minRating?: number | null;
  query?: string | null;
}

/** The data contract the screens depend on. `demoApi` and `liveApi` both implement it. */
export interface ReceiptImportScope {
  siteNumber: number;
  siteName: string;
  from: string;
  to: string;
}
export interface ReceiptImportResult {
  rawId: string;
  distinctObservations: number;
  qualification: string;
}
export interface ReceiptGroup {
  receiptNumber: string;
  association: string;
  coverage: string;
  lineCount: number;
  transactions: { siteNumber: number; transactionId: string; linkedTransactionId: string | null;
    sourceLocalTime: string; net: number; tax: number; tip: number; total: number }[];
}

export interface ReportingMapping {
  scope: "PRODUCT_NAME" | "CTB_PRODUCT" | "CTB_RECIPE" | "CTB_STOCK" | "WASTE_LINE";
  sourceSystem: "RESOLVED" | "CTB";
  entityKey: string;
  effectiveFrom: string;
  salesNature: "FOOD" | "BEVERAGE" | "OTHER" | "UNKNOWN";
  stockBucket: "KEGS" | "WINE" | "SPIRITS" | "TINNIES" | "OTHER_BEVERAGE" | "MERCHANDISE" | "MEAT" | "SEAFOOD" | "POULTRY" | "DAIRY" | "FROZEN" | "BREAD" | "UNKNOWN";
  itemRole: "SALE_PRODUCT" | "INGREDIENT" | "MODIFIER" | "MERCHANDISE" | "OTHER" | "UNKNOWN";
  businessArea: "PUB" | "CAFE" | "SHARED" | "UNKNOWN";
  lifecycle: "CURRENT" | "HISTORICAL" | "RETIRED" | "UNKNOWN";
  reason: string;
}
export interface ReportingMappingPreview {
  mapping: ReportingMapping;
  reviewable: boolean;
  evidence: string;
  through: string;
  observedRows: number;
  knownAmount: number | null;
  amountBasis: string;
  notes: string[];
}
export interface ClassifiedWasteLine {
  sourceSystem: string; sourceRecordRef: string; rawRecordId: string; date: string; name: string;
  quantity: number | null; sourceUnitCost: number | null; unit: string | null; unitSize: string | null;
  reason: string | null; supplier: string | null; recipeId: number | null; mappingRevisionId: number | null;
  mappingScope: string | null; mappingReason: string | null; salesNature: string; stockBucket: string;
  itemRole: string; businessArea: string; lifecycle: string;
}

export interface VenueSettings {
  address: string;
  revision: number;
  hours: { day: string; opensAt: string | null; closesAt: string | null; closesNextDay: boolean; closed: boolean }[];
}

export interface Api extends WorkspaceApi {
  getActualObservationReport(from: string, to: string, options?: { signal?: AbortSignal }): Promise<import("@/lib/actual-observation-report").ActualObservationReport>;
  getVenueSettings(options?: { signal?: AbortSignal }): Promise<VenueSettings>;
  saveVenueSettings(settings: VenueSettings): Promise<VenueSettings>;
  getReportingReviewQueue(domain: "SALES" | "SALES_BASIS" | "WASTAGE", from: string, to: string, page: number): Promise<ReportingReviewQueue>;
  getReportingMappings(to: string): Promise<ReportingMapping[]>;
  previewReportingMapping(mapping: ReportingMapping, through: string): Promise<ReportingMappingPreview>;
  saveReportingMapping(mapping: ReportingMapping): Promise<void>;
  getClassifiedWastage(from: string, to: string, page: number): Promise<ClassifiedWasteLine[]>;
  getWeeklyTargets(week: string): Promise<WeeklyTarget[]>;
  saveWeeklyTargets(input: { effectiveFrom: string; values: Record<string, number> }): Promise<WeeklyTarget[]>;
  getWeeklyReport(from?: string, weeks?: number, options?: { signal?: AbortSignal }): Promise<WeeklyReport>;
  uploadLightspeedReceiptCsv(dataset: "mapping" | "transactions", file: File, scope: ReceiptImportScope): Promise<ReceiptImportResult>;
  getReceiptGroup(saleNumber: string, from: string, to: string, options?: { signal?: AbortSignal }): Promise<ReceiptGroup>;
  getDashboardBootstrap(options?: { signal?: AbortSignal }): Promise<DashboardBootstrap>;
  getDashboardSummary(options?: { signal?: AbortSignal }): Promise<DashboardSummary>;
  getDashboardActivity(from?: string, to?: string, options?: { signal?: AbortSignal }): Promise<ActivityPoint[]>;
  listReconciliationExceptions(page: number, size: number, options?: { signal?: AbortSignal }): Promise<DataPage<ReconciliationException>>;
  listProductExceptions(page: number, size: number, options?: { signal?: AbortSignal }): Promise<DataPage<ReconciliationException>>;
  getReconciliationRecord(id: string, options?: { signal?: AbortSignal }): Promise<ReconciliationRecord>;
  getProductRecord(date: string, product: string, options?: { signal?: AbortSignal }): Promise<ReconciliationRecord>;
  listConnectorStatuses(options?: { signal?: AbortSignal }): Promise<ConnectorStatus[]>;
  runConnector(source: string): Promise<ConnectorStatus>;
  retryInvoiceFiles(): Promise<void>;
  /** Uploads a CSV drop for one connector (the OpenTable GuestCenter datasets). */
  uploadConnectorCsv(connectorName: string, file: File): Promise<void>;
  /** Fails with NOT_CONFIGURED when the assisted sync isn't enabled on this deployment. */
  getOpenTableSession(options?: { signal?: AbortSignal }): Promise<OpenTableSessionState>;
  startOpenTableSession(mode: OpenTableSyncMode): Promise<OpenTableSessionState>;
  /** Relays one input event; events arriving after sign-in completes are dropped silently. */
  sendOpenTableInput(input: OpenTableInput): Promise<void>;
  /** Stops the live view; `signOut` also clears the OpenTable login from the VM browser. */
  endOpenTableSession(signOut: boolean): Promise<void>;
  /** Subscribes to state and frames; returns an unsubscribe function. */
  watchOpenTableSession(handlers: OpenTableSessionHandlers): () => void;
  saveOverride(input: SaveOverrideInput): Promise<OverrideResult>;
  saveProductOverride(input: ProductOverrideInput): Promise<OverrideResult>;
  listResolutionRules(options?: { signal?: AbortSignal }): Promise<ResolutionRule[]>;
  saveResolutionRule(input: SaveResolutionRuleInput): Promise<ResolutionRule>;
  deleteResolutionRule(id: string): Promise<void>;
  getRecomputeStatus(options?: { signal?: AbortSignal }): Promise<RecomputeStatus>;
  listRuleAudit(options?: { signal?: AbortSignal }): Promise<RuleAuditEntry[]>;
  listReconciliationAudit(page: number, size: number, options?: { signal?: AbortSignal }): Promise<DataPage<ReconciliationAuditEntry>>;
  listProducts(options?: { signal?: AbortSignal }): Promise<string[]>;
  listDailySales(filter: SalesFilter, page: number, size: number, options?: RecordReadOptions): Promise<DataPage<DailySales>>;
  getLatestSales(options?: { signal?: AbortSignal }): Promise<LatestSales>;
  getReservationSummary(date: string, options?: { signal?: AbortSignal }): Promise<ReservationSummary | undefined>;
  getInventoryObservations(from: string, to: string, kind: "ALL" | "COUNT" | "WASTE", page: number, size: number, options?: { signal?: AbortSignal }): Promise<InventoryObservationPage>;
  getInventoryLines(from: string, to: string, options?: { signal?: AbortSignal }): Promise<InventoryLineBreakdown>;
  getInventorySummary(from: string, to: string, options?: { signal?: AbortSignal }): Promise<InventorySummary>;
  getInvoiceGraphSuppliers(from: string, to: string, options?: { signal?: AbortSignal }): Promise<SupplierGraphNode[]>;
  getInvoiceGraphInvoices(
    supplier: string,
    from: string,
    to: string, options?: { signal?: AbortSignal }): Promise<InvoiceGraphNode[]>;
  getInvoiceGraphLines(invoiceNumber: string, options?: { signal?: AbortSignal }): Promise<LineGraphNode[]>;
  getInvoiceGraphInvoicesById(supplierId: string, from: string, to: string, options?: { signal?: AbortSignal }): Promise<InvoiceGraphNode[]>;
  getInvoiceGraphLinesById(invoiceId: string, options?: { signal?: AbortSignal }): Promise<LineGraphNode[]>;
  listInvoices(
    filter: InvoiceFilter,
    page: number,
    size: number, options?: RecordReadOptions): Promise<DataPage<InvoiceSummary>>;
  getInvoice(invoiceNumber: string, options?: { signal?: AbortSignal }): Promise<InvoiceDetail>;
  getInvoiceById(invoiceId: string, options?: { signal?: AbortSignal }): Promise<InvoiceDetail>;
  getInvoiceDocuments(invoiceId: string, options?: { signal?: AbortSignal }): Promise<InvoiceDocument[]>;
  listInvoiceFlags(options?: { signal?: AbortSignal }): Promise<InvoiceIngestFlag[]>;
  /** Sources → domains → metrics → dashboards; requires `connectors` READ. */
  getPlatformMap(options?: { signal?: AbortSignal }): Promise<NetworkGraphDto>;
  getLabourSummary(from: string, to: string, options?: { signal?: AbortSignal }): Promise<LabourSummary>;
  listDailyCovers(from: string, to: string, options?: { signal?: AbortSignal }): Promise<DailyCovers[]>;
  getProvenance(metricId: string, date: string, options?: { signal?: AbortSignal }): Promise<Provenance>;
  getProductRankings(selection: ProductRankingSelection, options?: { signal?: AbortSignal; export?: boolean }): Promise<SourceProductRanking>;
  getTopSellers(from?: string, to?: string, limit?: number, options?: { signal?: AbortSignal }): Promise<TopSellersResult>;
  getSalesTrend(from?: string, to?: string, options?: { signal?: AbortSignal }): Promise<SalesTrendResult>;
  /** Runs a bounded catalogue query and returns the raw metric result (time-series or ranked list). */
  queryMetrics(query: MetricQuery, options?: { signal?: AbortSignal }): Promise<MetricResult>;
  listDashboards(options?: { signal?: AbortSignal }): Promise<SavedDashboardSummary[]>;
  getDashboard(id: string, options?: { signal?: AbortSignal }): Promise<DashboardDocument>;
  saveDashboard(input: SaveDashboardInput): Promise<DashboardDocument>;
  updateDashboard(id: string, input: SaveDashboardInput): Promise<DashboardDocument>;
  deleteDashboard(id: string): Promise<void>;
  renderDashboard(id: string, options?: { signal?: AbortSignal }): Promise<RenderedWidget[]>;
  listDashboardTemplates(options?: { signal?: AbortSignal }): Promise<DashboardTemplate[]>;
  createDashboardFromTemplate(templateId: string): Promise<DashboardDocument>;
  listDashboardRevisions(id: string, options?: { signal?: AbortSignal }): Promise<DashboardRevisionSummary[]>;
  restoreDashboardRevision(id: string, revision: number): Promise<DashboardDocument>;
  toggleDashboardPin(id: string): Promise<DashboardDocument>;
  getDashboardSharing(id: string, options?: { signal?: AbortSignal }): Promise<DashboardSharing>;
  setDashboardSharing(id: string, sharing: DashboardSharing): Promise<DashboardSharing>;
  listThreads(options?: { signal?: AbortSignal }): Promise<ConversationThreadSummary[]>;
  getThread(id: string, options?: { signal?: AbortSignal }): Promise<ConversationThreadView>;
  renameThread(id: string, title: string): Promise<ConversationThreadView>;
  deleteThread(id: string): Promise<void>;
  listRawRecords(
    filter: RawRecordFilter,
    page: number,
    size: number, options?: { signal?: AbortSignal }): Promise<DataPage<RawRecordSummary>>;
  getRawRecord(id: string, options?: { signal?: AbortSignal }): Promise<RawRecordDetail>;
  listCanonicalEntities(options?: { signal?: AbortSignal }): Promise<EntityDescriptor[]>;
  listCanonicalRows(entity: string, page: number, size: number, options?: RecordReadOptions): Promise<DataPage<GenericRow>>;
  listResolvedDomains(options?: { signal?: AbortSignal }): Promise<EntityDescriptor[]>;
  listResolvedRows(domain: string, page: number, size: number, options?: RecordReadOptions): Promise<DataPage<GenericRow>>;
  listPayments(filter: PaymentFilter, page: number, size: number, options?: RecordReadOptions): Promise<DataPage<PaymentRow>>;
  listDeletedSales(
    filter: DeletedSaleFilter,
    page: number,
    size: number, options?: RecordReadOptions): Promise<DataPage<DeletedSaleRow>>;
  getSaleCosting(saleNumber: string, from: string, to: string, options?: { signal?: AbortSignal }): Promise<SaleCosting>;
  listSaleItems(filter: SaleItemFilter, page: number, size: number, options?: RecordReadOptions): Promise<DataPage<SaleItemRow>>;
  getPaymentMix(from: string, to: string, options?: { signal?: AbortSignal }): Promise<PaymentMix[]>;
  getDeletedSaleTotals(from: string, to: string, options?: { signal?: AbortSignal }): Promise<DeletedSaleDay[]>;
  getSaleItemMix(from: string, to: string, options?: { signal?: AbortSignal }): Promise<SaleItemMix[]>;
  listForecastMetrics(options?: { signal?: AbortSignal }): Promise<ForecastMetric[]>;
  createForecastRun(input: CreateForecastInput): Promise<ForecastRun>;
  getRecipeComposition(recipeId: number, options?: {signal?:AbortSignal}): Promise<RecipeComposition | null>;
  getRecipeDetails(recipeId: number, options?: {signal?:AbortSignal}): Promise<RecipeDetails | null>;
  getRecipeCatalog(options?: {signal?:AbortSignal}): Promise<RecipeCatalog | null>;
  listForecastRuns(options?: { signal?: AbortSignal }): Promise<ForecastRun[]>;
  getForecastRun(id: string, options?: { signal?: AbortSignal }): Promise<ForecastRun>;
  getForecastComparison(id: string, options?: { signal?: AbortSignal }): Promise<ForecastComparison>;
  getRecipes(options?: { signal?: AbortSignal }): Promise<RecipeCosting[]>;
  getRecipeIngredients(recipeId: number, options?: { signal?: AbortSignal }): Promise<RecipeIngredient[]>;
  getCategoryTaxonomy(options?: { signal?: AbortSignal }): Promise<CategoryNode[]>;
  getCategoryDendrogram(options?: { signal?: AbortSignal }): Promise<DendrogramNode[]>;
  getCategoryEmbeddingSpace(options?: { signal?: AbortSignal }): Promise<ProductPoint[]>;
  /** Omit `status` (or pass null/undefined) for all assignments; never pass an empty string. */
  getCategoryAssignments(status?: string, options?: { signal?: AbortSignal }): Promise<AssignmentRow[]>;
  createCategory(input: CreateCategoryInput): Promise<CategoryNode>;
  /** Renames and/or regroups a category; a null field is left unchanged. */
  renameCategory(id: string, input: UpdateCategoryInput): Promise<void>;
  /** Deletes a category; its products return to UNASSIGNED. */
  deleteCategory(id: string): Promise<void>;
  moveProduct(productNameKey: string, categoryId: string): Promise<void>;
  clearProductOverride(productNameKey: string): Promise<void>;
  /** Submits an asynchronous categorisation run; accepted (202) immediately. */
  runClassification(kind: ClassificationRunKind): Promise<void>;
  /** Recent classification runs, newest first. */
  listClassificationRuns(options?: { signal?: AbortSignal }): Promise<ClassificationRun[]>;
  getClassificationPreview(id: string): Promise<ClassificationPreview>;
  getReviewOverview(from: string, to: string, options?: { signal?: AbortSignal }): Promise<ReviewOverview>;
  getReviewSentimentTrend(from: string, to: string, options?: { signal?: AbortSignal }): Promise<SentimentBucket[]>;
  getReviewRatingTrend(from: string, to: string, options?: { signal?: AbortSignal }): Promise<RatingTrendBucket[]>;
  getReviewAspects(from: string, to: string, options?: { signal?: AbortSignal }): Promise<AspectSentimentSummary[]>;
  getReviewRatings(from: string, to: string, options?: { signal?: AbortSignal }): Promise<RatingBucket[]>;
  getReviewSources(from: string, to: string, options?: { signal?: AbortSignal }): Promise<SourceSummary[]>;
  getReviews(filter: ReviewFilter, options?: { signal?: AbortSignal }): Promise<ReviewView[]>;

  /** The datasets the relational query backend exposes (authorized; unauthorized ones are hidden). */
  listQueryDatasets(options?: { signal?: AbortSignal }): Promise<QueryDataset[]>;
  /** A dataset's fields (denied explicitly when the role cannot read the dataset). */
  listQueryFields(dataset: string, options?: { signal?: AbortSignal }): Promise<QueryField[]>;
  /** The relationships the role may join. */
  listQueryRelationships(options?: { signal?: AbortSignal }): Promise<QueryRelationship[]>;
  /** Runs a validated, parameterised query plan and returns typed rows + schema metadata. */
  runQuery(plan: QueryPlan): Promise<QueryResult>;
  listSavedQueries(options?: { signal?: AbortSignal }): Promise<SavedQuerySummary[]>;
  getSavedQuery(id: string, options?: { signal?: AbortSignal }): Promise<SavedQueryDetail>;
  createSavedQuery(input: SaveQueryInput): Promise<SavedQueryDetail>;
  updateSavedQuery(id: string, input: SaveQueryInput): Promise<SavedQueryDetail>;
  deleteSavedQuery(id: string): Promise<void>;
  listSavedQueryRevisions(id: string, options?: { signal?: AbortSignal }): Promise<SavedQueryRevision[]>;
  restoreSavedQuery(id: string, revision: number): Promise<SavedQueryDetail>;
  /** Re-validates and re-authorizes a saved query, then runs it read-only. */
  runSavedQuery(id: string): Promise<QueryResult>;

  /** The pending taxonomy draft, in display order. */
  getCategorySuggestions(options?: { signal?: AbortSignal }): Promise<CategorySuggestion[]>;
  addCategorySuggestion(input: { name: string; groupName?: string | null }): Promise<CategorySuggestion>;
  /** Renames and/or regroups a suggestion; a null field is left unchanged. */
  updateCategorySuggestion(
    id: string,
    input: { name?: string | null; groupName?: string | null },
  ): Promise<void>;
  deleteCategorySuggestion(id: string): Promise<void>;
  /** Applies the draft: promotes its suggestions to confirmed categories and clears it. */
  applyCategorySuggestions(): Promise<CategoryNode[]>;

  listUsers(options?: { signal?: AbortSignal }): Promise<ManagedUser[]>;
  createUser(input: CreateUserInput): Promise<ManagedUser>;
  updateUser(id: string, input: UpdateUserInput): Promise<ManagedUser>;
  resetUserPassword(id: string, password: string): Promise<void>;
}

export interface WeeklyReportRow {
  id: string;
  section: string;
  label: string;
  unit: "AUD" | "PERCENT" | "STARS" | "count";
  days: (number | null)[];
  total: number | null;
  status: "QUALIFIED" | "UNAVAILABLE";
  notes: string[];
}

export interface WeeklyTarget { id: string; value: number; effectiveFrom: string; source: string }
export interface WeeklyReportAssessment {
  outcome: "MEETS_TARGET" | "BELOW_TARGET" | "ABOVE_LIMIT" | "OUTSIDE_RANGE" | "WITHHELD" | "UNAVAILABLE" | "SOURCE_QUALIFIED" | "TARGET";
  reason: "INCOMPLETE_EVIDENCE" | "NO_EFFECTIVE_TARGET" | "BASIS_MISMATCH" | "COMPARISON_UNAVAILABLE" | null;
}
export interface WeeklyWastage {
  lines: number; valuedLines: number; value: number | null;
  reasonCoverageLines: number | null; reasonCoverageValue: number | null;
  reasons: { reason: string; originalReasons: string[]; lines: number; valuedLines: number; value: number | null; shareOfValue: number | null }[];
}
export interface WeeklyStockCount { date: string; stocktakeId: number; lines: number; valuedLines: number; value: number | null; partial: boolean | null; locked: boolean | null }
export interface WeeklyReportWeek {
  start: string;
  end: string;
  dates: string[];
  rows: WeeklyReportRow[];
  assessments: Record<string, WeeklyReportAssessment>;
  targets: WeeklyTarget[];
  wastage: WeeklyWastage;
  stockCounts: WeeklyStockCount[];
}

export interface WeeklyReport {
  from: string;
  to: string;
  generatedAt: string;
  timezone: string;
  weeks: WeeklyReportWeek[];
}

/** An owner account as the user-management screen sees it. `self` is the caller's own row. */
export interface ManagedUser {
  id: string;
  email: string;
  displayName: string;
  active: boolean;
  createdAt: string;
  self: boolean;
}

export interface CreateUserInput {
  email: string;
  displayName: string;
  password: string;
}

export interface UpdateUserInput {
  displayName?: string;
  active?: boolean;
}

/** How a resolved value earned the operator's trust, strongest to weakest (backend `TrustState`). */
export type TrustState =
  | "VERIFIED"
  | "RESOLVED_BY_RULE"
  | "MANUALLY_OVERRIDDEN"
  | "SINGLE_SOURCE"
  | "CONFLICTED"
  | "INCOMPLETE"
  | "NOT_RECEIVED";

/** Freshness of the source data relative to its ingestion cadence (backend `FreshnessState`). */
export type FreshnessState = "FRESH" | "STALE" | "SOURCE_FAILURE" | "UNKNOWN";

/** Why a period carries no value, in venue-friendly language (backend `MissingDataStatus`). */
export type MissingDataStatus =
  | "ZERO"
  | "UNKNOWN"
  | "NOT_RECEIVED"
  | "UNRESOLVED"
  | "NOT_APPLICABLE"
  | "NOT_PERMITTED";

/**
 * Trust and freshness summary for a metric over a range (mirrors the backend `TrustSummary` record).
 * `threshold` is the backend `Duration`, serialized as an ISO 8601 duration (for example, `PT48H`).
 */
export interface TrustSummary {
  state: TrustState;
  freshness: FreshnessState;
  authoritativeSource: string | null;
  resolvedAt: string | null;
  lastIngestionAt: string | null;
  threshold: string | null;
}

/**
 * A value contributed by one source system (mirrors the backend `semantic.SourceValue`). Named
 * `ProvenanceSourceValue` because the reconciliation `SourceValue` above already occupies the
 * unqualified name with a different shape.
 */
export interface ProvenanceSourceValue {
  sourceSystem: string;
  value: number | null;
  recordedAt: string | null;
}

/** Why and how a resolved value was chosen (mirrors the backend `ResolutionDetail`). */
export interface ResolutionDetail {
  kind: string | null;
  source: string | null;
  reason: string | null;
  actor: string | null;
  at: string | null;
}

/** Full provenance for one resolved metric value on one date (mirrors the backend `Provenance`). */
export interface Provenance {
  metric: string;
  date: string;
  resolvedValue: number | null;
  trust: TrustSummary;
  sources: ProvenanceSourceValue[];
  resolution: ResolutionDetail;
  rawRecordIds: string[];
}

/** Optional filter for the data explorer's raw-record list. */
export interface RawRecordFilter {
  source?: string;
  fetcher?: string;
  method?: string;
  from?: string;
  to?: string;
}

/** Metadata for one raw ingestion record, without the payload bytes. */
export interface RawRecordSummary {
  id: string;
  sourceSystem: string;
  fetcherIdentity: string;
  fetchMethod: string;
  contentType: string;
  characterEncoding: string | null;
  fetchedAt: string;
  byteLength: number;
  sha256: string;
}

/** One raw record's metadata plus its payload. */
export interface RawRecordDetail {
  summary: RawRecordSummary;
  payload: string;
  isJson: boolean;
  sha256: string;
}

/** A browsable canonical entity type or resolved domain. */
export interface EntityDescriptor {
  id: string;
  label: string;
  placeholder: boolean;
}

/** One entity/domain row rendered as an ordered column map. */
export interface GenericRow {
  id: string;
  columns: Record<string, string>;
}

/** A paged result for the explorer's list endpoints. */
export interface DataPage<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

// ---- Relational query backend (Phase 3) ----

/** Native types exposed on dataset fields (mirrors `semantic.query.FieldType`). */
export type QueryFieldType =
  | "DATE"
  | "DECIMAL"
  | "TEXT"
  | "BOOLEAN"
  | "TIMESTAMP"
  | "UUID"
  | "INTEGER";

/** Whether a field is a grouping dimension or an aggregatable measure. */
export type QueryFieldKind = "DIMENSION" | "MEASURE";

/** How a dataset is read. */
export type QueryReadMode = "RESOLVED" | "CANONICAL_DIRECT";

/** One exposed field of a dataset (mirrors `semantic.query.FieldDescriptor`). */
export interface QueryField {
  name: string;
  column: string;
  type: QueryFieldType;
  unit: string | null;
  nullable: boolean;
  kind: QueryFieldKind;
  permission: string | null;
}

/** A registered dataset (mirrors `semantic.query.DatasetDescriptor`). */
export interface QueryDataset {
  id: string;
  table: string;
  readMode: QueryReadMode;
  grain: string;
  permission: string;
  currentFact: boolean;
  fields: QueryField[];
}

/** Relationship cardinality. */
export type QueryCardinality =
  | "ONE_TO_ONE"
  | "ONE_TO_MANY"
  | "MANY_TO_ONE"
  | "MANY_TO_MANY";

/** A registered relationship (mirrors `semantic.query.RelationshipDescriptor`). */
export interface QueryRelationship {
  id: string;
  from: string;
  to: string;
  joinKeys: { fromField: string; toField: string }[];
  cardinality: QueryCardinality;
  fanoutRisk: boolean;
  permission: string;
}

/** Aggregate functions the query layer supports. */
export type QueryAggregate = "SUM" | "AVG" | "MIN" | "MAX" | "COUNT" | "COUNT_DISTINCT";

/** Filter comparison operators. */
export type QueryFilterOp =
  | "EQ"
  | "NE"
  | "GT"
  | "GTE"
  | "LT"
  | "LTE"
  | "BETWEEN"
  | "IN"
  | "IS_NULL";

/** Time grain a DATE field may be grouped by. */
export type QueryGrain = "DAY" | "MONTH";

/** Sort direction. */
export type QuerySortDirection = "ASC" | "DESC";

/** A scalar value or a list of values for a predicate. */
export type QueryValue = string | number | boolean | null | (string | number | boolean | null)[];

/** One selected expression (mirrors `semantic.query.SelectItem`). */
export interface QuerySelectItem {
  field: string;
  aggregate?: QueryAggregate | null;
  distinct?: boolean;
}

/** A group-by item with optional time grain (mirrors `semantic.query.GroupByItem`). */
export interface QueryGroupByItem {
  field: string;
  grain?: QueryGrain | null;
}

/** An order-by item (mirrors `semantic.query.OrderByItem`). */
export interface QueryOrderByItem {
  field: string;
  direction: QuerySortDirection;
}

/** A leaf filter (mirrors `semantic.query.Predicate`). */
export interface QueryPredicate {
  field: string;
  op: QueryFilterOp;
  value: QueryValue;
}

/** A filter tree node: an AND/OR/NOT of children, or a leaf predicate. */
export interface QueryFilterNode {
  logic?: "AND" | "OR" | "NOT" | null;
  children?: QueryFilterNode[];
  predicate?: QueryPredicate | null;
}

/** A versioned query plan (mirrors `semantic.query.QueryPlan`). */
export interface QueryPlan {
  version: number;
  dataset: string;
  joins?: string[];
  select: QuerySelectItem[];
  filter?: QueryFilterNode | null;
  groupBy?: QueryGroupByItem[];
  orderBy?: QueryOrderByItem[];
  limit: number;
  offset: number;
}

/** One result column's schema metadata (mirrors `semantic.query.ResultColumn`). */
export interface QueryResultColumn {
  name: string;
  type: QueryFieldType;
  unit: string | null;
}

/** A query result (mirrors `semantic.query.QueryResult`). */
export interface QueryResult {
  notices?: string[];
  columns: QueryResultColumn[];
  rows: (string | number | boolean | null)[][];
  pagination: { limit: number; offset: number; truncated: boolean };
  semantics: {
    currentFact: boolean;
    grain: string;
    readMode: QueryReadMode;
    datasets: string[];
    asOf: string;
  };
}

// ---- Saved query definitions (Phase 4) ----

/** A saved query's list entry (mirrors `semantic.query.SavedQuerySummary`). */
export interface SavedQuerySummary {
  id: string;
  title: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

/** A saved query's full definition (mirrors `semantic.query.SavedQueryDetail`). */
export interface SavedQueryDetail extends SavedQuerySummary {
  plan: QueryPlan;
}

/** One revision snapshot (mirrors `semantic.query.SavedQueryRevisionView`). */
export interface SavedQueryRevision {
  revision: number;
  createdBy: string;
  createdAt: string;
}

/** Body for creating/updating a saved query (mirrors `semantic.query.SaveQueryRequest`). */
export interface SaveQueryInput {
  title: string;
  plan: QueryPlan;
}

/** Dated source observation, not a current balance or comparable valuation. */
export interface InventoryObservation {
  kind: "COUNT" | "WASTE"; sourceSystem: string; sourceRecordRef: string;
  logicalId: string; date: string; productName: string; stockCode: string | null;
  quantity: number; unit: string | null; unitSize: string | null;
  unitCost: number | null; sourceValue: number | null; area: string | null;
  stocktakePartial: boolean | null; stocktakeLocked: boolean | null;
  parentSourceId: number; recordedAt: string;
}
export interface InventoryObservationPage {
  observations: InventoryObservation[]; page: number; size: number; hasMore: boolean; notices: string[];
}

// Complete CTB recipe observations. Missing source values remain null.
export interface RecipeHeader {
  recipeId: number;
  name: string | null;
  folderId: number | null;
  active: boolean | null;
  locked: boolean | null;
  portionCount: number | null;
  portionSize: number | null;
  unitId: number | null;
  unit: string | null;
  totalCost: number | null;
  costPerPortion: number | null;
  costPerPortionIncludingLabour: number | null;
  labourCost: number | null;
  sellingPriceIncludingGst: number | null;
  revenueExcludingGst: number | null;
  gst: number | null;
  foodCostPercent: number | null;
  grossProfit: number | null;
  description: string | null;
  menuDescription: string | null;
  hints: string | null;
  preparationMinutes: number | null;
  productionItem: boolean | null;
  countableOnStocktake: boolean | null;
  videoUrl: string | null;
  recipeDate: string | null;
  createdByName: string | null;
  difficultyRating: number | null;
  barcode: string | null;
  stockCategoryId: number | null;
  foodCostLimit: number | null;
  foodCostLimitIncludingLabour: number | null;
}
export interface RecipeStock {
  lineId: number;
  stockId: number | null;
  stockCode: string | null;
  description: string | null;
  supplierName: string | null;
  supplierStockCode: string | null;
  quantity: number | null;
  unitId: number | null;
  unit: string | null;
  stockPackSize: number | null;
  stockUnitId: number | null;
  stockUnit: string | null;
  costPerPack: number | null;
  cost: number | null;
  usablePercent: number | null;
  wastagePercent: number | null;
  brokenLink: boolean | null;
}
export interface RecipeUsage {
  lineId: number;
  recipeId: number;
  name: string | null;
  quantity: number | null;
  unitId: number | null;
  unit: string | null;
  originalPortionSize: number | null;
  originalUnitId: number | null;
  originalUnit: string | null;
  convertedQuantity: number | null;
  sourceCostPerPortion: number | null;
  cost: number | null;
  costIncludingLabour: number | null;
  brokenLink: boolean | null;
}
export interface RecipeFolder {
  folderId: number;
  parentId: number | null;
  name: string | null;
}
export interface RecipeOutletAllocation {
  entityType: string | null;
  entityId: number;
  outletId: number;
  deallocated: boolean;
}
export interface RecipeDefinition {
  header: RecipeHeader;
  stocks: RecipeStock[];
  usages: RecipeUsage[];
  observedAt: string;
}
export interface RecipeCatalog {
  folders: RecipeFolder[];
  allocations: RecipeOutletAllocation[];
  observedAt: string;
}
export interface RecipeComposition {
  definition: RecipeDefinition;
  folderPath: string[];
  outlets: RecipeOutletAllocation[];
  sourceComponentTotal: number | null;
  calculatedTotal: number | null;
  difference: number | null;
  issues: string[];
  stale: boolean;
}

export interface RecipeEvidence {
 rawRecordId: string | null; sourceSystem: string; fetcher: string; endpoint: string;
 sourceRecordRef: string | null; capturedAt: string; ingestionRunId: string | null; sha256: string | null; entityRefs?: string[];
}
export interface RecipeField { path: string; value: string | null; type: string; }
export interface RecipeSection {
 recipeId: number; section: string; successful: boolean; notice: string | null;
 fields: RecipeField[]; evidence: RecipeEvidence;
}
export interface RecipeReference { recipeId: number; name: string | null; available: boolean; }
export interface RecipeDetails {
 recipeId: number; name: string | null; costSelection: string; sections: RecipeSection[];
 latestAttempts: RecipeSection[]; usedIn: RecipeReference[]; uses: RecipeReference[];
 compositionSources: RecipeEvidence[];
 collection?: { source:string; connector:string; lastRunAt:string | null; status:string } | null;
 collectionEnabled?: boolean;
 freshnessLimitSeconds?: number;
}

export interface ReportingReviewItem {
  scope: ReportingMapping["scope"]; sourceSystem: ReportingMapping["sourceSystem"]; entityKey: string; names: string; recipeId: number | null;
  firstDate: string | null; lastDate: string | null; observations: number;
  knownExposure: number | null; missingBasisGross: number | null; missingBasis: number; unresolved: number;
  policies: string; holds: string | null; evidence: string;
}
export interface ReportingReviewQueue {
  items: ReportingReviewItem[]; hasMore: boolean;
  days: {date: string; salesCoverage: number | null; unclassifiedSales: number | null;
    missingTax: number; unresolved: number; belowThreshold: boolean}[];
  wastage: {lines: number; classifiedLines: number; reasonLines: number; missingCost: number;
    missingDate: number; knownValue: number | null; unknownValue: number | null};
}

/** Source populations stay separate, including overlapping dates. */
export interface ProductRankingSelection {
  source: "LIGHTSPEED" | "CTB"; from: string; to: string; name: string | null;
  order: "REVENUE" | "SIGNED_UNITS"; page: number; limit: number;
}
export interface SourceProductRanking {
  selection: ProductRankingSelection; generatedAt: string; basis: "NET_REVENUE" | "GROSS_REVENUE";
  items: { identity: string; name: string | null; signedUnits: number | string | null;
    revenue: number | string | null; observedDays: number; observations: number }[];
  matchingGroups: number; observedDays: number; allGroups: boolean; notices: string[];
}
