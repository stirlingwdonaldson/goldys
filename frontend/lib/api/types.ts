import type { RecordReadOptions } from "@/lib/record-sort";
import type { WorkspaceApi } from "./workspace";
import type { CustomLogic, ResolutionRule, RuleStrategy } from "@/lib/rule-logic";

export type { CustomLogic, ResolutionRule, RuleStrategy };

export type { CurrentUser } from "./auth-schema";

export interface HealthResponse {
  status: string;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  correlationId?: string;
  fields?: Record<string, string>;
}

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

export interface ActivityPoint {
  date: string;

  clean: number;

  failed: number;
}

export type FailureClass = "FALSE_FLAG" | "NEEDS_REVIEW" | "RECOVERABLE" | "NON_RECOVERABLE";

export interface ClassifiedFailure {
  type: string;
  message: string | null;
  at: string;
  failureClass?: FailureClass | null;
}

export interface ConnectorFailureScope {
  scope: string;
  failureType: string;
  retainedRawIds: string[];
}

export interface ConnectorFailureEvidence {
  runId: string;
  source: string;
  connectorName: string;
  status: "FAILED" | "PARTIAL";
  startedAt: string;
  completedAt: string | null;
  failureType: string;
  failureAt: string;
  failureCount: number;
  scope: "UNKNOWN";
  failureScopes: ConnectorFailureScope[];
  failureScopeCount: number;
}

export interface IngestionRunEvidence {
  runId: string; source: string; connectorName: string; recordedStatus: string; startedAt: string;
  reasons: (ClassifiedFailure & { stackTrace?: string | null })[];
  failures: (ClassifiedFailure & { scopes: ConnectorFailureScope[]; note: boolean })[];
  stages: { stage: string; outcome: string; dataset: string; at: string }[];
  rawRecords: { rawId: string; sha256: string; deliveryRef: string | null; fetcherIdentity: string; parentRawId: string | null }[];
  moreRawRecords: boolean; companionRunIds: string[]; recoveryRunId: string | null;
  acquired: number; processed: number | null; deferred: number | null;
}

export type RunHistoryStatus = "SUCCESS" | "PARTIAL" | "FAILED" | "NO_NEW_DATA" | "RUNNING";

export interface RunHistoryConnectorSummary {
  source: string;
  connectorName: string;
  total: number;
  success: number;
  partial: number;
  failed: number;
  noNewData: number;
  running: number;
  withNotes: number;
  lastRunAt: string | null;
  lastFailureAt: string | null;
  meanDurationSeconds: number | null;
  meanFailureDurationSeconds: number | null;
}

export interface RunHistoryDatasetSummary {
  source: string;
  connectorName: string;
  dataset: string;
  observedRuns: number;
  records: number;
  lastDeliveredAt: string | null;
  failedRuns: number;
  failureCount: number;
  lastFailureAt: string | null;
  failureTypes: string[];
}

export interface RunHistoryFailureCause {
  source: string;
  connectorName: string;
  failureType: string;
  count: number;
  firstAt: string;
  lastAt: string;
  example: string | null;
  datasets: string[];
  failureClass: FailureClass | null;
}

export interface RunHistoryDay {
  date: string;
  success: number;
  partial: number;
  failed: number;
  noNewData: number;
  running: number;
}

export interface RunHistoryRun {
  runId: string;
  source: string;
  connectorName: string;
  status: RunHistoryStatus;
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number | null;
  fetchedCount: number;
  persistedCount: number;
  failureSummary: string | null;
  datasets: { dataset: string; records: number; firstFetchedAt: string; lastFetchedAt: string }[];
  failures: ClassifiedFailure[];
  notes: ClassifiedFailure[];
  closedByRunId: string | null;
  closureBasis: ClosureBasis | null;
}

export type ClosureBasis = "BYTE_IDENTITY" | "COVERAGE";

export interface RunHistoryFailureEvent {
  runId: string;
  source: string;
  connectorName: string;
  runStatus: RunHistoryStatus;
  failureType: string;
  message: string | null;
  at: string;
  datasets: string[];
  failureClass: FailureClass | null;
  closedByRunId: string | null;
}

export interface ConnectorRunHistory {
  from: string;
  to: string;
  days: number;
  totalRuns: number;
  connectors: RunHistoryConnectorSummary[];
  datasets: RunHistoryDatasetSummary[];
  failureCauses: RunHistoryFailureCause[];
  noteCauses: RunHistoryFailureCause[];
  daily: RunHistoryDay[];
  recentRuns: RunHistoryRun[];
  recentFailures: RunHistoryFailureEvent[];
  recentRunsTruncated: boolean;
  recentFailuresTruncated: boolean;
  sourceDaily: RunHistorySourceDaily;
}

export interface RunHistorySourceDay {
  source: string;
  date: string;
  success: number;
  partial: number;
  failed: number;
  noNewData: number;
  running: number;
}

export interface RunHistorySourceDaily {
  zone: string;
  firstDate: string;
  lastDate: string;
  days: RunHistorySourceDay[];
}

export interface ConnectorStatus {
  source: string;
  connectorName: string;
  lastRunAt: string | null;
  status: ConnectorRunStatus;
  failureCount: number;

  failure?: (ClassifiedFailure & { stackTrace?: string | null }) | null;

  runnable: boolean;
  evidence?: {
    runId: string; recordedStatus: string;
    qualifications: ClassifiedFailure[];
    unresolvedRuns: number; oldestUnresolvedRunId: string | null; oldestFailureAt: string | null;
    heldDeliveries: { runId: string; reason: NonNullable<ConnectorStatus["failure"]> | null }[];
  } | null;
}

export type CompletenessDayStatus =
  | "COMPLETE"
  | "EMPTY"
  | "NEEDS_REVIEW"
  | "FAILED"
  | "MISSING"
  | "IN_PROGRESS"
  | "NOT_EXPECTED";

export interface CompletenessIssue {
  type: string;
  failureClass: FailureClass;
  connectorName: string;
  runs: number;
  latestRunId: string | null;
}

export interface CompletenessSourceDay {
  source: string;
  date: string;
  status: CompletenessDayStatus;
  reason: string;
  runs: number;
  landed: number;
  published: { dataset: string; records: number; expected: boolean; missing: boolean }[];
  held: CompletenessIssue[];
  failed: CompletenessIssue[];
  recoveredFailures: number;
}

export interface SourceFreshness {
  source: string;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  expectedEveryMinutes: number;
  stale: boolean;
  signInNeeded: boolean;
  capturedThrough: string | null;
}

export interface SalesAgreementDay {
  date: string;
  lightspeed: number | null;
  lightspeedBasis: "LIGHTSPEED" | "LIGHTSPEED_PAYMENTS" | null;
  ctb: number | null;
  difference: number | null;
  tolerance: number | null;
  conflict: boolean;
}

export interface DataCompleteness {
  from: string;
  to: string;
  timezone: string;
  generatedAt: string;
  sources: SourceFreshness[];
  days: CompletenessSourceDay[];
  salesAgreement: SalesAgreementDay[];
}

export type OpenTableSessionStateName =
  | "DISCONNECTED"
  | "LOGIN_REQUIRED"
  | "SYNCING"
  | "DONE"
  | "FAILED";

export type OpenTableSyncMode = "INCREMENTAL" | "FULL";

export interface OpenTableSessionState {
  state: OpenTableSessionStateName;
  mode: OpenTableSyncMode;

  runStatus: string | null;

  detail: string | null;
  at: string;
}

export interface OpenTableFrame {
  jpegBase64: string;
  width: number;
  height: number;
}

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

  onClosed(): void;
}

export interface DailySales {
  date: string;
  source: string;
  totalSales: number | string;
  gst: number | string;
  net: number | string;
}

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

export interface DailyCovers {
  date: string;
  covers: number;
  authoritativeSource: string | null;
  hasConflict: boolean;
}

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

export interface PendingLabour {
  date: string;
  department: string;
  shifts: number;
  hours: number | null;
  openShifts: number;
}

export interface StaffShiftBreak {
  start: string | null;
  end: string | null;
  minutes: number;
  paid: boolean;
}

export interface StaffShift {
  id: string;
  date: string;
  status: "ROSTERED" | "PENDING" | "APPROVED";
  onLeave: boolean;
  staffRef: string | null;
  staffName: string | null;
  department: string | null;
  start: string | null;
  end: string | null;
  hours: number | null;
  paidBreakMinutes: number | null;
  unpaidBreakMinutes: number | null;
  breaks: StaffShiftBreak[];
  rosteredStart: string | null;
  rosteredEnd: string | null;
  rosteredHours: number | null;
}

export interface StaffShifts {
  from: string;
  to: string;
  shifts: StaffShift[];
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
  pending?: PendingLabour[];
}

export interface InventorySummary {
  from: string;
  to: string;
  purchases: number | null;
  wastage: number | null;

  foodCostPercent: number | null;
  notices?: string[];
}

export interface UomUnitCost {
  uom: string | null;
  lineTotal: number;
  quantity: number | null;
  unitCost: number | null;
}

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

export interface InventoryLineBreakdown {
  from: string;
  to: string;
  unitCostByUom: UomUnitCost[];
  cogsBySupplier: SupplierCogs[];
}

export interface NetworkNodeDto {
  id: string;

  kind: string;
  label: string;
  subtitle: string | null;

  tone: string;
  size: number;
  group: string | null;
  href: string | null;
}

export interface NetworkEdgeDto {
  source: string;
  target: string;
  weight: number;
  label: string | null;
}

export interface NetworkGraphDto {
  nodes: NetworkNodeDto[];
  edges: NetworkEdgeDto[];
}

export interface SupplierGraphNode {
  supplierId?: string | null;
  invoicesWithoutLines?: number;
  notices?: string[];
  name: string;
  invoiceCount: number;
  totalSpend: number | null;
}

export interface InvoiceGraphNode {
  invoiceId?: string | null;
  amountExTax?: number | null;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number | null;
  purchaseNumber: string | null;
  pdfFilename: string | null;
}

export interface LineGraphNode {
  productNameKey: string;
  stockCode: string | null;
  quantity: number | null;
  unitCost: number | null;
  lineTotal: number;
  uom: string | null;

  lineTotalIncTax?: number | null;
  lineGstAmount?: number | null;
  lineTaxRate?: number | null;
  incGst?: boolean | null;
}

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

export interface InvoiceDocument { documentId: string; filename: string | null; linkedAt: string; }

export interface InvoiceDetail extends InvoiceSummary {
  canReadDocuments?: boolean;
  numberAmbiguous?: boolean;
  lineSubtotal?: number | null;
  headerDifference?: number | null;
  notices?: string[];

  amountExTax: number | null;
  gstAmount: number | null;
  freightAmount: number | null;
  lines: LineGraphNode[];
}

export interface InvoiceFilter {
  supplier?: string;
  from?: string;
  to?: string;
}

export interface LatestSales {
  date: string | null;
  total: number | null;
  authoritativeSource: string | null;
}

export interface RecipeCosting {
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

  menuState: string;

  priceSource: string;
  lastSoldPrice: number | null;
  lastSoldCost: number | null;
  lastSoldDate: string | null;
}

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

export interface CategoryNode {
  description?: string | null;
  id: string;
  name: string;
  groupName: string | null;
  productCount: number;
}

export interface DendrogramNode {
  id: string;
  parentId: string | null;
  isLeaf: boolean;
  productNameKey: string | null;
  mergeHeight: number;
  size: number;
}

export interface ProductPoint {
  productNameKey: string;
  x: number;
  y: number;
  categoryId: string | null;
  confidence: number | null;
}

export interface AssignmentRow {
  productNameKey: string;
  categoryId: string | null;
  categoryName: string | null;
  groupName: string | null;
  confidence: number | null;
  source: string | null;
  status: string;
}

export interface CreateCategoryInput {
  name: string;
  groupName?: string | null;
  displayOrder: number;
  description?: string | null;
}

export interface UpdateCategoryInput {
  description?: string | null;
  name?: string | null;
  groupName?: string | null;
}

export type ClassificationRunKind = "CLUSTER" | "ASSIGN" | "FULL";

export type ClassificationRunStatus = "RUNNING" | "SUCCEEDED" | "FAILED" | "PARTIAL";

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

  startedAt: string;

  finishedAt: string | null;
  errorMessage: string | null;
}

export interface CategorySuggestion {
  id: string;
  runId: string | null;
  name: string;
  groupName: string | null;
  displayOrder: number;
  hint: string | null;
}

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

export interface DashboardBootstrap {
  summary: DashboardSummary;
  latestSales: LatestSales;
  salesTrend: SalesTrendResult;
  activity: ActivityPoint[];
  topSellers: TopSellersResult;
  coversToday: CoversToday;
  foodCost: FoodCost;
}

export interface CoversToday {
  covers: number | null;
  bookings: number | null;
  noShows: number | null;
}

export interface FoodCost {
  from: string;
  to: string;
  notices: string[];
  foodCostPercent: number | null;
  purchases: number | null;
  wastage: number | null;
}

export interface TopSeller {
  name: string;
  quantitySold: number | string | null;
  amount: number | string | null;
  hasConflict: boolean;
}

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
  id?: string;
  entityType: string;
  fieldKey: string;
  strategy: RuleStrategy;
  sourcePriority?: string[];
  agreementTolerance?: number | null;
  customLogic?: CustomLogic;
}

export type RecomputeState = "idle" | "recomputing" | "complete" | "failed";

export interface RecomputeStatus {
  state: RecomputeState;
  lastChangedAt: string | null;
}

export interface RuleAuditEntry {
  ruleId: string | null;
  entityType: string;
  fieldKey: string;
  change: "created" | "updated" | "deleted";
  at: string;
  by: string;
}

export type ReconciliationAuditChange =
  | "created"
  | "updated"
  | "deleted"
  | "set"
  | "removed";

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

export interface MetricQuery {
  metric: string;
  range: { from: string; to: string; calendar: "TRADING" | "CALENDAR" };
  grain: "DAY" | "WEEK" | "MONTH" | "TOTAL";
  dimensions: string[];
  comparison: string | null;
}

export type MetricResult = TimeSeriesMetricResult | RankedListMetricResult;

export interface MetricSeriesPoint {
  bucketStart: string;
  value: number | string | null;
  status: MissingDataStatus | null;
}

export interface MetricSeries {
  dimensionValue: string | null;
  points: MetricSeriesPoint[];
}

export interface MetricRankedItem {
  label: string;
  primary: number | string;
  secondary: number | string | null;
  hasConflict: boolean;
}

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

export interface TimeSeriesMetricResult {
  metric: string;
  series: MetricSeries[];
  notices: string[];
  provenance: MetricResultProvenance;
}

export interface RankedListMetricResult {
  metric: string;
  items: MetricRankedItem[];
  notices: string[];
  provenance: MetricResultProvenance;
}

export interface WidgetLayout {
  w: number;
  h: number;
}

export interface SavedWidget {
  content?: string | null;
  id: string;
  renderType: string;
  queries: MetricQuery[];
  layout: WidgetLayout;

  savedQueryId?: string | null;
}

export interface DashboardFilters {
  dateRange: { from: string; to: string; calendar: "TRADING" | "CALENDAR" } | null;
  comparison: string | null;
  dimensions: string[];
}

export type Visibility = "PRIVATE" | "SHARED" | "ORG_WIDE";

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

export interface RenderedWidget {
  widgetId: string;
  widget: import("@/components/widgets/types").WidgetSpec | null;
  deniedResource: string | null;
  notices?: string[];

  trust: TrustSummary | null;
}

export interface DashboardTemplate {
  id: string;
  name: string;
  description: string;
  widgets: SavedWidget[];
}

export interface DashboardMetric {
  id: string;
  name: string;
  definition: string;
  unit: string;
  sourceDomain: string;
  dimensions: string[];
  grains: string[];
  renderTypes: string[];
  deniedResource: string | null;
}

export interface DashboardRevisionSummary {
  revision: number;
  createdBy: string;
  createdAt: string;
}

export interface DashboardSharingRole {
  department: { value: string };
  seniority: { value: string };
}

export interface DashboardSharing {
  visibility: Visibility;
  roles: DashboardSharingRole[];
}

export interface ConversationThreadSummary {
  provider?: string | null;
  model?: string | null;
  id: string;
  title: string;
  updatedAt: string;

  lastPreview: string;
}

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

export interface ConversationThreadView {
  id: string;
  title: string;
  messages: ConversationMessage[];
}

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
  saleClosedTenMinuteTime?: string | null;
  adjustment?: SaleAdjustment | null;
  tradingDate: string;
  saleNumber: string | null;
  siteNumber?: number | null;
  receiptAssociation?: string;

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

export interface PaymentImportQualification {
  unresolvedRows: number;
  affectedDates: string[];
  hasUndatedRows: boolean;
  notices: string[];
  days: { date: string; count: number }[];
  undatedRows: number;
}

export interface PaymentMix {
  tradingDate: string;
  paymentTypeName: string;
  amount: number | string;
  tip: number | string;
  count: number;
  hasConflict: boolean;
}

export interface DeletedSaleDay {
  tradingDate: string;
  count: number;
  totalIncTax: number | string;
  totalTax: number | string;
  hasConflict: boolean;
}

export interface SaleItemMix {
  tradingDate: string;
  categoryName: string;
  quantity: number | string;
  amount: number | string;
  hasConflict: boolean;
}

export interface PaymentFilter {
  from?: string;
  to?: string;
  paymentType?: string;
  saleNumber?: string;
}

export interface DeletedSaleFilter {
  from?: string;
  to?: string;
  saleNumber?: string;
}

export interface SaleItemFilter {
  from?: string;
  to?: string;
  category?: string;
  saleNumber?: string;
}

export interface SalesFilter {
  source?: string;
  from?: string;
  to?: string;
}

export type ForecastRunStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";

export interface ForecastMetric {
  metric: string;
  name: string;
  unit: string;
  sourceDomain: string;
  requiredPermission: string;
}

export interface ForecastSeriesPoint {
  date: string;

  median: number | null;
  p10: number | null;
  p90: number | null;
}

export interface ForecastDayRow extends ForecastSeriesPoint {
  food: number | null;

  bev: number | null;

  baseline: number | null;

  bookedCovers: number | null;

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

export interface ForecastAccuracyMetric {
  mae: number | null;
  rmse: number | null;
  mape: number | null;
  n: number | null;
}

export interface ForecastImportanceRow {
  feature: string | null;
  importance: number | null;
}

export interface BacktestRow {
  date: string | null;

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

export interface WeekdayErrorRow {
  day: string | null;
  n: number | null;
  mae: number | null;
  mape: number | null;
  meanActual: number | null;
  meanPredicted: number | null;
}

export interface ForecastBacktest {
  rows: BacktestRow[] | null;
  byWeekday: WeekdayErrorRow[] | null;
  residualMean: number | null;
  residualStd: number | null;
  worstDays: BacktestRow[] | null;
}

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

export interface ForecastRun {
  id: string;
  status: ForecastRunStatus;
  targetMetric: string;
  covariates: string[];

  historyFrom: string;

  historyTo: string;
  horizonDays: number;

  createdAt: string;
  series: ForecastDayRow[] | null;
  errorMessage: string | null;
  modelVersion: string | null;
  diagnostics: ForecastDiagnostics | null;
  notices?: string[];
}

export interface CreateForecastInput {
  target: string;
  covariates: string[];

  historyFrom: string;
  horizonDays: number;
}

export interface ForecastComparisonPoint {
  date: string;
  predictedMedian: number;
  actual: number | null;
}

export interface ForecastComparison {
  runId: string;
  mape: number | null;
  mae: number | null;
  points: ForecastComparisonPoint[];
}

export interface ReviewOverview {
  total: number;
  averageRating: number;
  positive: number;
  neutral: number;
  negative: number;
  wouldRecommendPct: number | null;
}

export interface SentimentBucket {
  periodStart: string;
  positive: number;
  neutral: number;
  negative: number;
}

export interface RatingTrendBucket {
  periodStart: string;
  avgRating: number | null;
  recommendPercent: number | null;
}

export interface AspectSentimentSummary {
  aspect: string;
  mentions: number;
  positive: number;
  neutral: number;
  negative: number;
}

export interface RatingBucket {
  stars: number;
  given: number;
  predicted: number;
}

export interface SourceSummary {
  source: string;
  total: number;
  averageRating: number;
  positive: number;
  negative: number;
}

export interface AspectSentimentView {
  aspect: string;
  label: string;
  confidence: number;
}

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

export interface ReviewFilter {
  from?: string | null;
  to?: string | null;
  source?: string | null;
  sentiment?: string | null;
  aspect?: string | null;
  minRating?: number | null;
  query?: string | null;
}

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
  createWeeklyReportDraft(from: string, weeks: number): Promise<WeeklyReportSnapshot>;
  getWeeklyReportDraft(id: string, options?: { signal?: AbortSignal }): Promise<WeeklyReportSnapshot>;
  getWeeklyReportWorkbook(kind: "drafts" | "issued", id: string, options?: { signal?: AbortSignal }): Promise<WeeklyReportWorkbook>;
  issueWeeklyReport(input: WeeklyReportIssueInput): Promise<IssuedWeeklyReport>;
  getIssuedWeeklyReport(id: string, options?: { signal?: AbortSignal }): Promise<IssuedWeeklyReport>;
  listIssuedWeeklyReports(from: string, weeks: number, offset?: number, options?: { signal?: AbortSignal }): Promise<{ items: WeeklyReportIssueSummary[]; hasMore: boolean }>;

  uploadLightspeedReceiptCsv(dataset: "mapping" | "transactions", file: File, scope: ReceiptImportScope): Promise<ReceiptImportResult>;
  getReceiptGroup(saleNumber: string, from: string, to: string, options?: { signal?: AbortSignal }): Promise<ReceiptGroup>;
  getDashboardBootstrap(options?: { signal?: AbortSignal }): Promise<DashboardBootstrap>;
  getDashboardSummary(options?: { signal?: AbortSignal }): Promise<DashboardSummary>;
  getDashboardActivity(from?: string, to?: string, options?: { signal?: AbortSignal }): Promise<ActivityPoint[]>;
  listReconciliationExceptions(page: number, size: number, options?: { signal?: AbortSignal }): Promise<DataPage<ReconciliationException>>;
  listProductExceptions(page: number, size: number, options?: { signal?: AbortSignal }): Promise<DataPage<ReconciliationException>>;
  getReconciliationRecord(id: string, options?: { signal?: AbortSignal }): Promise<ReconciliationRecord>;
  getProductRecord(date: string, product: string, options?: { signal?: AbortSignal }): Promise<ReconciliationRecord>;
  getIngestionRun(runId: string, options?: { signal?: AbortSignal }): Promise<IngestionRunEvidence>;
  listConnectorFailures(page: number, options?: { signal?: AbortSignal }): Promise<{ items: ConnectorFailureEvidence[]; hasMore: boolean }>;
  listConnectorStatuses(options?: { signal?: AbortSignal }): Promise<ConnectorStatus[]>;
  getConnectorRunHistory(days: number, options?: { signal?: AbortSignal }): Promise<ConnectorRunHistory>;
  getDataCompleteness(range: { from?: string; to?: string }, options?: { signal?: AbortSignal }): Promise<DataCompleteness>;
  runConnector(source: string): Promise<ConnectorStatus>;
  retryInvoiceFiles(): Promise<void>;

  uploadConnectorCsv(connectorName: string, file: File): Promise<void>;

  getOpenTableSession(options?: { signal?: AbortSignal }): Promise<OpenTableSessionState>;
  startOpenTableSession(mode: OpenTableSyncMode): Promise<OpenTableSessionState>;

  sendOpenTableInput(input: OpenTableInput): Promise<void>;

  endOpenTableSession(signOut: boolean): Promise<void>;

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
  getWastage(from: string, to: string, options?: { signal?: AbortSignal }): Promise<WastagePage>;
  getStocktakes(from: string, to: string, options?: { signal?: AbortSignal }): Promise<StocktakeList>;
  getStocktakeLines(stocktakeId: number, options?: { signal?: AbortSignal }): Promise<StocktakeLines>;
  getTopItemStockCover(horizonDays?: number, options?: { signal?: AbortSignal }): Promise<StockCoverForecast>;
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

  getPlatformMap(options?: { signal?: AbortSignal }): Promise<NetworkGraphDto>;
  getLabourSummary(from: string, to: string, options?: { signal?: AbortSignal }): Promise<LabourSummary>;
  getStaffShifts(from: string, to: string, options?: { signal?: AbortSignal }): Promise<StaffShifts>;
  listDailyCovers(from: string, to: string, options?: { signal?: AbortSignal }): Promise<DailyCovers[]>;
  getProvenance(metricId: string, date: string, options?: { signal?: AbortSignal }): Promise<Provenance>;
  getProductRankings(selection: ProductRankingSelection, options?: { signal?: AbortSignal; export?: boolean }): Promise<SourceProductRanking>;
  getTopSellers(from?: string, to?: string, limit?: number, options?: { signal?: AbortSignal }): Promise<TopSellersResult>;
  getSalesTrend(from?: string, to?: string, options?: { signal?: AbortSignal }): Promise<SalesTrendResult>;

  queryMetrics(query: MetricQuery, options?: { signal?: AbortSignal }): Promise<MetricResult>;
  listDashboards(options?: { signal?: AbortSignal }): Promise<SavedDashboardSummary[]>;
  getDashboard(id: string, options?: { signal?: AbortSignal }): Promise<DashboardDocument>;
  saveDashboard(input: SaveDashboardInput): Promise<DashboardDocument>;
  updateDashboard(id: string, input: SaveDashboardInput, options?: { autosave?: boolean }): Promise<DashboardDocument>;
  deleteDashboard(id: string): Promise<void>;
  renderDashboard(id: string, options?: { signal?: AbortSignal }): Promise<RenderedWidget[]>;
  listDashboardTemplates(options?: { signal?: AbortSignal }): Promise<DashboardTemplate[]>;
  listDashboardMetrics(options?: { signal?: AbortSignal }): Promise<DashboardMetric[]>;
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
  getPaymentImportQualification(from: string, to: string, options?: { signal?: AbortSignal }): Promise<PaymentImportQualification>;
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

  getCategoryAssignments(status?: string, options?: { signal?: AbortSignal }): Promise<AssignmentRow[]>;
  createCategory(input: CreateCategoryInput): Promise<CategoryNode>;

  renameCategory(id: string, input: UpdateCategoryInput): Promise<void>;

  deleteCategory(id: string): Promise<void>;
  moveProduct(productNameKey: string, categoryId: string): Promise<void>;
  clearProductOverride(productNameKey: string): Promise<void>;

  runClassification(kind: ClassificationRunKind): Promise<void>;

  listClassificationRuns(options?: { signal?: AbortSignal }): Promise<ClassificationRun[]>;
  getClassificationPreview(id: string): Promise<ClassificationPreview>;
  getReviewOverview(from: string, to: string, options?: { signal?: AbortSignal }): Promise<ReviewOverview>;
  getReviewSentimentTrend(from: string, to: string, options?: { signal?: AbortSignal }): Promise<SentimentBucket[]>;
  getReviewRatingTrend(from: string, to: string, options?: { signal?: AbortSignal }): Promise<RatingTrendBucket[]>;
  getReviewAspects(from: string, to: string, options?: { signal?: AbortSignal }): Promise<AspectSentimentSummary[]>;
  getReviewRatings(from: string, to: string, options?: { signal?: AbortSignal }): Promise<RatingBucket[]>;
  getReviewSources(from: string, to: string, options?: { signal?: AbortSignal }): Promise<SourceSummary[]>;
  getReviews(filter: ReviewFilter, options?: { signal?: AbortSignal }): Promise<ReviewView[]>;

  listQueryDatasets(options?: { signal?: AbortSignal }): Promise<QueryDataset[]>;

  listQueryFields(dataset: string, options?: { signal?: AbortSignal }): Promise<QueryField[]>;

  listQueryRelationships(options?: { signal?: AbortSignal }): Promise<QueryRelationship[]>;

  runQuery(plan: QueryPlan): Promise<QueryResult>;
  listSavedQueries(options?: { signal?: AbortSignal }): Promise<SavedQuerySummary[]>;
  getSavedQuery(id: string, options?: { signal?: AbortSignal }): Promise<SavedQueryDetail>;
  createSavedQuery(input: SaveQueryInput): Promise<SavedQueryDetail>;
  updateSavedQuery(id: string, input: SaveQueryInput): Promise<SavedQueryDetail>;
  deleteSavedQuery(id: string): Promise<void>;
  listSavedQueryRevisions(id: string, options?: { signal?: AbortSignal }): Promise<SavedQueryRevision[]>;
  restoreSavedQuery(id: string, revision: number): Promise<SavedQueryDetail>;

  runSavedQuery(id: string): Promise<QueryResult>;

  getCategorySuggestions(options?: { signal?: AbortSignal }): Promise<CategorySuggestion[]>;
  addCategorySuggestion(input: { name: string; groupName?: string | null }): Promise<CategorySuggestion>;

  updateCategorySuggestion(
    id: string,
    input: { name?: string | null; groupName?: string | null },
  ): Promise<void>;
  deleteCategorySuggestion(id: string): Promise<void>;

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

export type TrustState =
  | "VERIFIED"
  | "RESOLVED_BY_RULE"
  | "MANUALLY_OVERRIDDEN"
  | "SINGLE_SOURCE"
  | "CONFLICTED"
  | "INCOMPLETE"
  | "NOT_RECEIVED";

export type FreshnessState = "FRESH" | "STALE" | "SOURCE_FAILURE" | "UNKNOWN";

export type MissingDataStatus =
  | "ZERO"
  | "UNKNOWN"
  | "NOT_RECEIVED"
  | "UNRESOLVED"
  | "NOT_APPLICABLE"
  | "NOT_PERMITTED";

export interface TrustSummary {
  state: TrustState;
  freshness: FreshnessState;
  authoritativeSource: string | null;
  resolvedAt: string | null;
  lastIngestionAt: string | null;
  threshold: string | null;
}

export interface ProvenanceSourceValue {
  sourceSystem: string;
  value: number | null;
  recordedAt: string | null;
}

export interface ResolutionDetail {
  kind: string | null;
  source: string | null;
  reason: string | null;
  actor: string | null;
  at: string | null;
}

export interface Provenance {
  metric: string;
  date: string;
  resolvedValue: number | null;
  trust: TrustSummary;
  sources: ProvenanceSourceValue[];
  resolution: ResolutionDetail;
  rawRecordIds: string[];
}

export interface RawRecordFilter {
  source?: string;
  fetcher?: string;
  method?: string;
  from?: string;
  to?: string;
}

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

export interface RawRecordDetail {
  summary: RawRecordSummary;
  payload: string;
  isJson: boolean;
  sha256: string;
}

export interface EntityDescriptor {
  id: string;
  label: string;
  placeholder: boolean;
}

export interface GenericRow {
  id: string;
  columns: Record<string, string>;
}

export interface DataPage<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export type QueryFieldType =
  | "DATE"
  | "DECIMAL"
  | "TEXT"
  | "BOOLEAN"
  | "TIMESTAMP"
  | "UUID"
  | "INTEGER";

export type QueryFieldKind = "DIMENSION" | "MEASURE";

export type QueryReadMode = "RESOLVED" | "CANONICAL_DIRECT";

export interface QueryField {
  name: string;
  column: string;
  type: QueryFieldType;
  unit: string | null;
  nullable: boolean;
  kind: QueryFieldKind;
  permission: string | null;
}

export interface QueryDataset {
  id: string;
  table: string;
  readMode: QueryReadMode;
  grain: string;
  permission: string;
  currentFact: boolean;
  fields: QueryField[];
}

export type QueryCardinality =
  | "ONE_TO_ONE"
  | "ONE_TO_MANY"
  | "MANY_TO_ONE"
  | "MANY_TO_MANY";

export interface QueryRelationship {
  id: string;
  from: string;
  to: string;
  joinKeys: { fromField: string; toField: string }[];
  cardinality: QueryCardinality;
  fanoutRisk: boolean;
  permission: string;
}

export type QueryAggregate = "SUM" | "AVG" | "MIN" | "MAX" | "COUNT" | "COUNT_DISTINCT";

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

export type QueryGrain = "DAY" | "MONTH";

export type QuerySortDirection = "ASC" | "DESC";

export type QueryValue = string | number | boolean | null | (string | number | boolean | null)[];

export interface QuerySelectItem {
  field: string;
  aggregate?: QueryAggregate | null;
  distinct?: boolean;
}

export interface QueryGroupByItem {
  field: string;
  grain?: QueryGrain | null;
}

export interface QueryOrderByItem {
  field: string;
  direction: QuerySortDirection;
}

export interface QueryPredicate {
  field: string;
  op: QueryFilterOp;
  value: QueryValue;
}

export interface QueryFilterNode {
  logic?: "AND" | "OR" | "NOT" | null;
  children?: QueryFilterNode[];
  predicate?: QueryPredicate | null;
}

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

export interface QueryResultColumn {
  name: string;
  type: QueryFieldType;
  unit: string | null;
}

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

export interface SavedQuerySummary {
  id: string;
  title: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavedQueryDetail extends SavedQuerySummary {
  plan: QueryPlan;
}

export interface SavedQueryRevision {
  revision: number;
  createdBy: string;
  createdAt: string;
}

export interface SaveQueryInput {
  title: string;
  plan: QueryPlan;
}

export interface InventoryObservation {
  kind: "COUNT" | "WASTE"; sourceSystem: string; sourceRecordRef: string;
  logicalId: string; date: string; productName: string; stockCode: string | null;
  quantity: number; unit: string | null; unitSize: string | null;
  unitCost: number | null; sourceValue: number | null; area: string | null;
  stocktakePartial: boolean | null; stocktakeLocked: boolean | null;
  parentSourceId: number; recordedAt: string;
}
export type SalesNature = "FOOD" | "BEVERAGE" | "OTHER" | "UNKNOWN";
export interface WastageLine {
  sourceSystem: string; sourceRecordRef: string; wastageRecordId: number; lineId: number;
  date: string; productName: string; recipeId: number | null; supplierName: string | null;
  quantity: number; unit: string | null; unitSize: string | null;
  unitCost: number | null; lineValue: number | null; reason: string | null; salesNature: SalesNature;
}
export interface WastagePage { from: string; to: string; lines: WastageLine[]; truncated: boolean; notices: string[] }
export interface StocktakeHeader {
  sourceSystem: string; stocktakeId: number; date: string; description: string | null; outletName: string | null;
  sourceTotalValue: number | null; partial: boolean | null; locked: boolean | null;
  lineCount: number; linesWithoutValue: number; knownLineValue: number | null; areaCount: number;
}
export interface StocktakeList { from: string; to: string; stocktakes: StocktakeHeader[]; truncated: boolean; notices: string[] }
export interface StocktakeLine {
  sourceRecordRef: string; lineId: number; area: string | null; stockId: number | null; stockCode: string | null;
  productName: string; supplierName: string | null; quantity: number | null; unit: string | null;
  unitCost: number | null; lineValue: number | null;
}
export interface StocktakeLines { stocktakeId: number; lines: StocktakeLine[]; truncated: boolean; notices: string[] }

export type StockCoverStatus = "OK" | "SHORTFALL" | "SHORTFALL_OPEN_ORDER" | "NO_COUNT" | "NO_FORECAST";
export interface StockCoverSaleItem { name: string; serves: number }
export interface StockCoverDay {
  date: string;
  forecastPacks: number | null; lowPacks: number | null; highPacks: number | null;
  deliveriesPacks: number;
  expectedOnHandPacks: number | null;
  shortfall: boolean;
}
export interface StockCoverOpenOrder { orderNo: string; orderDate: string; status: string; total: number | null }
export type StockCoverLossSource = "MEASURED" | "RECIPE";
export interface StockCoverLoss {
  source: StockCoverLossSource; lossPercent: number | null; lossPerPack: number | null; lossUnit: string | null;
  measuredFrom: string | null; measuredTo: string | null; countedUsePacks: number | null; pouredPacks: number | null; note: string | null;
}
export interface StockCoverItem {
  rank: number; stockCode: string; description: string; supplierName: string | null;
  packSize: number | null; packUnit: string | null;
  volumeUsed: number | null; volumeUnit: string | null;
  saleItems: StockCoverSaleItem[];
  countedPacks: number | null; receivedSinceCountPacks: number | null; usedSinceCountPacks: number | null; onHandTodayPacks: number | null;
  days: StockCoverDay[];
  firstShortfallDate: string | null;
  status: StockCoverStatus;
  openOrders: StockCoverOpenOrder[];
  loss: StockCoverLoss;
}
export interface StockCoverForecast {
  asOf: string; horizonDays: number; maxHorizonDays: number; modelVersion: string | null;
  rankingFrom: string; rankingTo: string;
  stocktakeId: number | null; stocktakeDate: string | null;
  items: StockCoverItem[];
  notices: string[];
}
export interface InventoryObservationPage {
  observations: InventoryObservation[]; page: number; size: number; hasMore: boolean; notices: string[];
}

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

export interface WeeklyReportSnapshot {
  id: string;
  report: WeeklyReport;
  definitionVersion: string;
  calculationVersion: string;
  workbookSha256: string;
}
export interface WeeklyReportIssueInput {
  draftId: string;
  priorIssueId: string | null;
  correctionReason: string | null;
}
export interface IssuedWeeklyReport extends WeeklyReportIssueInput {
  id: string;
  issuedAt: string;
  issuedBy: string;
  snapshot: WeeklyReportSnapshot;
}
export interface WeeklyReportIssueSummary extends WeeklyReportIssueInput {
  id: string;
  issuedAt: string;
  issuedBy: string;
  from: string;
  to: string;
}
export interface WeeklyReportWorkbook {
  filename: string;
  contentType: string;
  base64: string;
  sha256: string;
}
