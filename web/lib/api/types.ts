import type { CurrentUser } from "./auth-schema";

export type { CurrentUser } from "./auth-schema";

export interface LoginInput {
  email: string;
  password: string;
}

export interface Api extends ReportingApi, DataApi, ForecastDiagnosticsApi {
  currentUser(): Promise<CurrentUser | null>;
  login(input: LoginInput): Promise<CurrentUser>;
  logout(): Promise<void>;
  changePassword(input: ChangePasswordInput): Promise<void>;
  getVenueSettings(): Promise<VenueSettings>;
  saveVenueSettings(settings: VenueSettings): Promise<VenueSettings>;
  listUsers(): Promise<ManagedUser[]>;
  createUser(input: CreateUserInput): Promise<ManagedUser>;
  updateUser(id: string, input: UpdateUserInput): Promise<ManagedUser>;
  resetUserPassword(id: string, password: string): Promise<void>;
}

export interface ReportingApi extends SalesApi, StockApi, CashApi, GuestsApi {
  getWeeklyReport(from: string, weeks: number): Promise<WeeklyReport>;
  createWeeklyReportWorkbook(from: string, weeks: number): Promise<WeeklyReportWorkbook>;
  downloadWeeklyReport(from: string, weeks: number): Promise<WeeklyReportDownload>;
  getLabourSummary(from: string, to: string): Promise<LabourSummary>;
  getLabourPercent(from: string, to: string): Promise<LabourPercent>;
  getStaffShifts(from: string, to: string): Promise<StaffShifts>;
  getDataCompleteness(from: string, to: string): Promise<DataCompleteness>;
  getTopItemStockCover(horizonDays: number): Promise<StockCoverForecast>;
  getReservationSummary(date: string): Promise<ReservationSummary | null>;
  getWeeklyTargets(week: string): Promise<WeeklyTarget[]>;
  saveWeeklyTargets(edit: WeeklyTargetEdit): Promise<WeeklyTarget[]>;
  listForecastRuns(): Promise<ForecastRun[]>;
  createForecastRun(input: CreateForecastInput): Promise<ForecastRun>;
}

export interface ForecastDiagnosticsApi {
  getForecastRun(id: string): Promise<ForecastRun>;
  getForecastComparison(id: string): Promise<ForecastComparison>;
  listForecastMetrics(): Promise<ForecastMetric[]>;
}

export interface GuestsApi {
  getReservationDays(from: string, to: string): Promise<ReservationSummary[]>;
  getReservationCovers(from: string, to: string): Promise<CoversMetric[]>;
  getReviewOverview(from: string, to: string): Promise<ReviewOverview>;
  getReviewRatings(from: string, to: string): Promise<RatingBucket[]>;
  getReviewAspects(from: string, to: string): Promise<AspectSentimentSummary[]>;
  listReviews(filter: ReviewFilter): Promise<ReviewView[]>;
}

export interface CashApi {
  getPaymentMix(from: string, to: string): Promise<PaymentMix[]>;
  getPaymentImportQualification(from: string, to: string): Promise<PaymentImportQualification>;
  getPlatformFigures(from: string, to: string): Promise<PlatformFigureComparison[]>;
}

export interface StockApi {
  getInventorySummary(from: string, to: string): Promise<InventorySummary>;
  getInventoryLines(from: string, to: string): Promise<InventoryLineBreakdown>;
  getWastage(from: string, to: string): Promise<WastagePage>;
  getStocktakes(from: string, to: string): Promise<StocktakeList>;
  getActualCogs(from: string, to: string): Promise<ActualCogs>;
  getStockVariance(from: string, to: string): Promise<StockVariance>;
  getStocktakeLines(stocktakeId: number): Promise<StocktakeLines>;
  listInvoices(filter: InvoiceFilter, page: number, size: number): Promise<DataPage<InvoiceSummary>>;
  getInvoice(invoiceNumber: string): Promise<InvoiceDetail>;
  getInvoiceById(invoiceId: string): Promise<InvoiceDetail>;
  listInvoiceFlags(): Promise<InvoiceIngestFlag[]>;
  getInvoiceDocuments(invoiceId: string): Promise<InvoiceDocument[]>;
  getInvoiceDocumentPdf(invoiceId: string, documentId: string, disposition: "inline" | "attachment", signal?: AbortSignal): Promise<FileStream>;
  getRecipes(): Promise<RecipeCosting[]>;
  getRecipeComposition(recipeId: number): Promise<RecipeComposition | null>;
  getRecipeDetails(recipeId: number): Promise<RecipeDetails | null>;
}

export interface SalesApi {
  getTopSellers(from: string, to: string, limit: number): Promise<TopSellersResult>;
  getSaleItemMix(from: string, to: string): Promise<SaleItemMix[]>;
  getDeletedSaleTotals(from: string, to: string): Promise<DeletedSaleDay[]>;
  listSaleItems(filter: RecordFilter, page: number, size: number, sort?: RecordSort): Promise<DataPage<SaleItemRow>>;
  listPayments(filter: RecordFilter, page: number, size: number, sort?: RecordSort): Promise<DataPage<PaymentRow>>;
  listDeletedSales(filter: RecordFilter, page: number, size: number, sort?: RecordSort): Promise<DataPage<DeletedSaleRow>>;
}

export type Amount = number | string | null;

export interface DataPage<T> { items: T[]; total: number; page: number; size: number }

export interface RecordFilter { from: string; to: string; saleNumber?: string; paymentType?: string; category?: string }

export interface RecordSort { field: string; direction: "asc" | "desc" }

export interface MetricCoverage {
  from: string;
  to: string;
  observedDates: string[];
  unresolvedDates: string[];
  absentDates: string[];
  expectedTradingPopulationKnown: boolean;
}

export interface TopSeller { name: string; quantitySold: Amount; amount: Amount; hasConflict: boolean }

export interface TopSellersResult { items: TopSeller[]; notices: string[]; coverage: MetricCoverage }

export interface SaleItemMix { tradingDate: string; categoryName: string; quantity: Amount; amount: Amount; hasConflict: boolean }

export interface DeletedSaleDay { tradingDate: string; count: number; totalIncTax: Amount; totalTax: Amount; hasConflict: boolean }

export interface SaleItemRow {
  tradingDate: string;
  saleNumber: string | null;
  receiptLineId: string;
  itemName: string | null;
  categoryName: string | null;
  quantitySold: number | null;
  amount: Amount;
  soldPriceIncTax: Amount;
  totalTax: Amount;
  orderType: string | null;
  staffName: string | null;
  registerName: string | null;
  tableNumber: string | null;
  productNumber?: string | null;
  sku?: string | null;
  costIncTax?: Amount;
  saleType?: string | null;
  receiptAssociation?: string | null;
  saleClosedTenMinuteTime?: string | null;
}

export interface PaymentRow {
  tradingDate: string;
  saleNumber: string;
  paymentTypeName: string | null;
  paymentTypeCode?: string | null;
  lspayPaymentMode?: string | null;
  reconciled?: string | null;
  amount: Amount;
  tip: Amount;
  tendered?: Amount;
  surcharge: Amount;
  paymentCount?: number | null;
  registerName: string | null;
  staffName: string | null;
  customerName: string | null;
}

export interface DeletedSaleRow {
  tradingDate: string;
  saleNumber: string;
  orderType: string | null;
  note: string | null;
  totalIncTax: Amount;
  totalExTax: Amount;
  openedRegisterName: string | null;
  staffName: string | null;
  deletedByStaffName: string | null;
  tableNumber: string | null;
  totalTax?: Amount;
  totalCost?: Amount;
  deletedRegisterName?: string | null;
  customerName?: string | null;
}

export type ForecastRunStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";

export interface ForecastDay {
  date: string;
  median: number | null;
  p10: number | null;
  p90: number | null;
  food: number | null;
  bev: number | null;
  baseline?: number | null;
  bookedCovers?: number | null;
  observedBookedCovers?: number | null;
  publicHoliday?: boolean | null;
  publicHolidayName?: string | null;
  publicHolidayEve?: boolean | null;
  dayAfterPublicHoliday?: boolean | null;
  schoolHoliday?: boolean | null;
  uniInSession?: boolean | null;
  serviceTempMaxC?: number | null;
  serviceRainMm?: number | null;
  weatherSource?: string | null;
}

export interface ForecastAccuracy {
  mae: number | null;
  rmse: number | null;
  mape: number | null;
  n: number | null;
}

export interface ForecastImportance {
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

export interface WeekdayError {
  day: string | null;
  n: number | null;
  mae: number | null;
  mape: number | null;
  meanActual: number | null;
  meanPredicted: number | null;
}

export interface ForecastBacktest {
  rows: BacktestRow[] | null;
  byWeekday: WeekdayError[] | null;
  residualMean: number | null;
  residualStd: number | null;
  worstDays: BacktestRow[] | null;
}

export interface ForecastDiagnostics {
  reliable: boolean | null;
  beatsBaseline: boolean | null;
  warnings: string[] | null;
  modelVersion?: string | null;
  diagnosticModel?: string | null;
  validationMethod?: string | null;
  trainedRows?: number | null;
  features?: string[] | null;
  holdoutNetXgboost?: ForecastAccuracy | null;
  holdoutNetBaseline?: ForecastAccuracy | null;
  holdoutFood?: ForecastAccuracy | null;
  holdoutBev?: ForecastAccuracy | null;
  cvNetXgboost?: ForecastAccuracy | null;
  cvNetBaseline?: ForecastAccuracy | null;
  importance?: ForecastImportance[] | null;
  backtest?: ForecastBacktest | null;
}

export interface ForecastMetric {
  metric: string;
  name: string;
  unit: string;
  sourceDomain: string;
  requiredPermission: string;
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

export interface ForecastRun {
  id: string;
  status: ForecastRunStatus;
  targetMetric: string;
  historyFrom: string;
  historyTo: string;
  horizonDays: number;
  createdAt: string;
  series: ForecastDay[] | null;
  errorMessage: string | null;
  diagnostics: ForecastDiagnostics | null;
  covariates?: string[];
  modelVersion?: string | null;
  notices?: string[];
  dataGaps?: string[];
  modelNotes?: string[];
}

export interface CreateForecastInput { target: string; covariates: string[]; historyFrom: string; horizonDays: number }

export interface WeeklyTargetEdit { effectiveFrom: string; values: Record<string, number> }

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

export interface WeeklyReportWorkbook {
  filename: string;
  contentType: string;
  base64: string;
  sha256: string;
}

export interface WeeklyReportDownload {
  filename: string;
  contentType: string;
  base64: string;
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
  incompleteShifts: number;
  unapprovedShifts: number;
  unapprovedHours: number | null;
}

export interface LabourSalesDay {
  date: string;
  wages: number | null;
  fohWages: number | null;
  bohWages: number | null;
  netSales: number | null;
  unapprovedShifts: number;
}

export interface LabourPercent {
  from: string;
  to: string;
  labourPercent: number | null;
  fohPercent: number | null;
  bohPercent: number | null;
  wages: number | null;
  netSales: number | null;
  excludedDays: string[];
  days: LabourSalesDay[];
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
}

export type CompletenessDayStatus = "COMPLETE" | "EMPTY" | "NEEDS_REVIEW" | "FAILED" | "MISSING" | "IN_PROGRESS" | "NOT_EXPECTED";

export interface CompletenessSourceDay {
  source: string;
  date: string;
  status: CompletenessDayStatus;
  reason: string;
  datasets?: { dataset: string; records: number; expected: boolean; missing: boolean }[];
}

export interface SourceFreshness {
  source: string;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  stale: boolean;
  signInNeeded: boolean;
  capturedThrough: string | null;
}

export interface SalesAgreementDay {
  date: string;
  lightspeed: number | null;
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

export interface ReservationSummary {
  date: string;
  bookings: number;
  attended: number | null;
  covers: number | null;
  cancelled: number;
  noShows: number | null;
  walkIns: number | null;
  bookedCovers: number;
  expectedBookings: number;
  avgPartySize: Amount;
  noShowRate: Amount;
  bookingToCoverConversion: Amount;
}

export interface CoversMetric { date: string; covers: number | null; authoritativeSource: string; hasConflict: boolean }

export type ReviewSentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE";

export interface ReviewOverview { total: number; averageRating: number; positive: number; neutral: number; negative: number; wouldRecommendPct: number | null }

export interface RatingBucket { stars: number; given: number; predicted: number }

export interface AspectSentimentSummary { aspect: string; mentions: number; positive: number; neutral: number; negative: number }

export interface AspectSentimentView { aspect: string; label: string; confidence: number }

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
  predictedRating: Amount;
  comment: string | null;
  guestName: string | null;
  aspects: AspectSentimentView[];
}

export interface ReviewFilter { from: string; to: string; sentiment?: ReviewSentiment }

export type StockCoverStatus = "OK" | "SHORTFALL" | "SHORTFALL_OPEN_ORDER" | "NO_COUNT" | "NO_FORECAST";

export interface StockCoverItem {
  rank: number;
  stockCode: string;
  description: string;
  supplierName: string | null;
  onHandTodayPacks: number | null;
  firstShortfallDate: string | null;
  status: StockCoverStatus;
}

export interface StockCoverForecast {
  asOf: string;
  horizonDays: number;
  modelVersion: string | null;
  stocktakeId: number | null;
  stocktakeDate: string | null;
  items: StockCoverItem[];
  notices: string[];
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

export interface FileStream {
  body: ReadableStream<Uint8Array>;
  contentType: string;
  contentDisposition: string | null;
  contentLength: string | null;
}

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

export interface InvoiceIngestFlag {
  flagType: string;
  invoiceNumber: string | null;
  pdfFilename: string | null;
  stockCode: string | null;
  detail: string | null;
  occurredAt: string;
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

export interface CogsStocktake { stocktakeId: number; date: string; value: number; food: number | null; bev: number | null }

export interface CogsSide {
  openingStock: number; purchasesExGst: number; closingStock: number; cogs: number;
  netSales: number | null; cogsPercent: number | null;
}

export type CogsWeekStatus = "CLOSED" | "WAITING_FOR_COUNT" | "NO_COUNT" | "INCOMPLETE";

export interface CogsWeek {
  weekStart: string; weekEnd: string;
  opening: CogsStocktake | null; closing: CogsStocktake | null;
  purchasesExGst: number | null; invoices: number;
  cogs: number | null; netSales: number | null; cogsPercent: number | null;
  status: CogsWeekStatus; missingReason: string | null;
  ctbCogs: number | null; ctbDifference: number | null;
  food: CogsSide | null; bev: CogsSide | null;
  otherGlPurchasesExGst: number | null; unclassifiedPurchasesExGst: number | null;
}

export type StockVarianceKey = "FOOD" | "BEV" | "KEGS" | "OTHER";

export interface StockVarianceItem {
  stockCode: string | null; description: string | null; category: string | null;
  variance: number; salesRecorded: boolean; countedOnce: boolean;
}

export interface StockVarianceGroup {
  key: StockVarianceKey;
  variance: number | null; under: number | null; over: number | null;
  openingValue: number | null; closingValue: number | null;
  itemsCounted: number; itemsNotCounted: number; itemsCountedOnce: number; itemsWithoutSales: number;
  varianceWithoutSales: number | null; missingReason: string | null;
  largest: StockVarianceItem[];
}

export interface StockVariancePeriod {
  openingStocktakeId: number; openingDate: string; closingStocktakeId: number; closingDate: string;
  recordedAt: string | null; missingReason: string | null; groups: StockVarianceGroup[];
}

export interface StockVariance { from: string; to: string; periods: StockVariancePeriod[]; skippedStocktakes: string[]; basis: string[] }

export interface ActualCogs { from: string; to: string; weeks: CogsWeek[]; basis: string[] }

export interface StocktakeList { from: string; to: string; stocktakes: StocktakeHeader[]; truncated: boolean; notices: string[] }

export interface StocktakeLine {
  sourceRecordRef: string; lineId: number; area: string | null; stockId: number | null; stockCode: string | null;
  productName: string; supplierName: string | null; quantity: number | null; unit: string | null;
  unitCost: number | null; lineValue: number | null;
}

export interface StocktakeLines { stocktakeId: number; lines: StocktakeLine[]; truncated: boolean; notices: string[] }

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
  rawRecordId: string | null;
  sourceSystem: string;
  fetcher: string;
  endpoint: string;
  sourceRecordRef: string | null;
  capturedAt: string;
  ingestionRunId: string | null;
  sha256: string | null;
  entityRefs?: string[];
}

export interface RecipeField { path: string; value: string | null; type: string }

export interface RecipeSection {
  recipeId: number;
  section: string;
  successful: boolean;
  notice: string | null;
  fields: RecipeField[];
  evidence: RecipeEvidence;
}

export interface RecipeReference { recipeId: number; name: string | null; available: boolean }

export interface RecipeDetails {
  recipeId: number;
  name: string | null;
  costSelection: string;
  sections: RecipeSection[];
  latestAttempts: RecipeSection[];
  usedIn: RecipeReference[];
  uses: RecipeReference[];
  compositionSources: RecipeEvidence[];
  collection?: { source: string; connector: string; lastRunAt: string | null; status: string } | null;
  collectionEnabled?: boolean;
  freshnessLimitSeconds?: number;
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

export type PlatformFigureStatus = "AGREES" | "DISAGREES" | "OURS_MISSING" | "PLATFORM_ONLY" | "DIFFERENCE" | "NOT_COMPARED";

export interface PlatformFigureComparison {
  source: string;
  report: string;
  metric: string;
  scope: string;
  periodKind: string;
  periodStart: string;
  periodEnd: string;
  unit: string;
  taxBasis: string | null;
  platformValue: number | string | null;
  ourMetric: string | null;
  ourValue: number | string | null;
  difference: number | string | null;
  resolvedMinusOurs: number | string | null;
  status: PlatformFigureStatus;
  capturedAt: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface VenueHours {
  day: string;
  opensAt: string | null;
  closesAt: string | null;
  closesNextDay: boolean;
  closed: boolean;
}

export interface VenueSettings {
  address: string;
  revision: number;
  hours: VenueHours[];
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

export type { AskAnswer, AskEvent, AskThread, AskTraceEntry, AskTrustState, AskWidget } from "./ask-schema";

export interface AskInput {
  threadId: string;
  message: string;
}

export interface AskThreadSummary {
  id: string;
  title: string;
  updatedAt: string;
  lastPreview: string;
}

export interface Api {
  askGoldys(input: AskInput, signal?: AbortSignal): Promise<AsyncIterable<import("./ask-schema").AskEvent>>;
  listAskThreads(): Promise<AskThreadSummary[]>;
  getAskThread(id: string): Promise<import("./ask-schema").AskThread>;
}

export interface DataApi {
  listConnectorStatuses(): Promise<ConnectorStatus[]>;
  listConnectorFailures(page: number): Promise<ConnectorFailurePage>;
  runConnector(source: string): Promise<ConnectorStatus>;
  getConnectorRunHistory(days: number): Promise<ConnectorRunHistory>;
  getIngestionRun(runId: string): Promise<IngestionRunEvidence>;
  retryInvoiceFiles(): Promise<void>;
  listReconciliationExceptions(page: number, size: number): Promise<DataPage<ReconciliationException>>;
  listProductExceptions(page: number, size: number): Promise<DataPage<ReconciliationException>>;
  getReconciliationRecord(date: string): Promise<ReconciliationRecord>;
  getProductRecord(date: string, product: string): Promise<ReconciliationRecord>;
  saveOverride(input: SaveOverrideInput): Promise<OverrideResult>;
  saveProductOverride(input: ProductOverrideInput): Promise<OverrideResult>;
  listResolutionRules(): Promise<ResolutionRule[]>;
  getRecomputeStatus(): Promise<RecomputeStatus>;
  listReconciliationAudit(page: number, size: number): Promise<DataPage<ReconciliationAuditEntry>>;
  getOpenTableSession(): Promise<OpenTableSessionState>;
  startOpenTableSession(mode: OpenTableSyncMode): Promise<OpenTableSessionState>;
  sendOpenTableInput(input: OpenTableInput): Promise<void>;
  endOpenTableSession(signOut: boolean): Promise<void>;
  watchOpenTableSession(signal: AbortSignal): Promise<AsyncIterable<OpenTableEvent>>;
}

export type OpenTableSessionStateName = "DISCONNECTED" | "LOGIN_REQUIRED" | "SYNCING" | "DONE" | "FAILED";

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
  | { type: "mouse"; action: "down" | "up" | "move"; x: number; y: number; button?: "none" | "left" | "middle" | "right"; clickCount?: number }
  | { type: "wheel"; x: number; y: number; deltaX: number; deltaY: number }
  | { type: "key"; action: "down" | "up"; key: string; modifiers?: number }
  | { type: "text"; text: string };

export type OpenTableEvent = { type: "state"; state: OpenTableSessionState } | { type: "frame"; frame: OpenTableFrame };

export type ConnectorRunStatus = "success" | "partial" | "failed" | "no_new_data" | "running" | "never_run";

export type FailureClass = "FALSE_FLAG" | "NEEDS_REVIEW" | "RECOVERABLE" | "NON_RECOVERABLE";

export interface ClassifiedFailure {
  type: string;
  message: string | null;
  at: string;
  failureClass?: FailureClass | null;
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
    runId: string;
    recordedStatus: string;
    qualifications: ClassifiedFailure[];
    unresolvedRuns: number;
    oldestUnresolvedRunId: string | null;
    oldestFailureAt: string | null;
    heldDeliveries: { runId: string; reason: ClassifiedFailure | null }[];
  } | null;
}

export interface ConnectorFailureScope { scope: string; failureType: string; retainedRawIds: string[] }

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
  failureScopes: ConnectorFailureScope[];
  failureScopeCount: number;
}

export interface ConnectorFailurePage { items: ConnectorFailureEvidence[]; hasMore: boolean }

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

export interface RunHistoryDay { date: string; success: number; partial: number; failed: number; noNewData: number; running: number }

export type ClosureBasis = "BYTE_IDENTITY" | "COVERAGE";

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

export interface RunHistorySourceDay { source: string; date: string; success: number; partial: number; failed: number; noNewData: number; running: number }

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
  sourceDaily: { zone: string; firstDate: string; lastDate: string; days: RunHistorySourceDay[] };
}

export interface IngestionRunEvidence {
  runId: string;
  source: string;
  connectorName: string;
  recordedStatus: string;
  startedAt: string;
  reasons: (ClassifiedFailure & { stackTrace?: string | null })[];
  failures: (ClassifiedFailure & { scopes: ConnectorFailureScope[]; note: boolean })[];
  stages: { stage: string; outcome: string; dataset: string; at: string }[];
  rawRecords: { rawId: string; sha256: string; deliveryRef: string | null; fetcherIdentity: string; parentRawId: string | null }[];
  moreRawRecords: boolean;
  companionRunIds: string[];
  recoveryRunId: string | null;
  acquired: number;
  processed: number | null;
  deferred: number | null;
}

export interface SourceValue { source: string; value: string | null }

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
  authoritativeSource?: string | null;
  overrideReason?: string | null;
  overrideActor?: string | null;
  overrideAt?: string | null;
}

export interface ReconciliationRecord { id: string; entity: string; entityType: string; fields: ReconciliationField[] }

export interface SaveOverrideInput { recordId: string; field: string; source: string; reason?: string; global?: boolean }

export interface ProductOverrideInput { date: string; product: string; source: string; reason?: string; global?: boolean }

export interface OverrideResult { ok: boolean; recordId: string; field: string }

export type RuleStrategy = "priority" | "manual" | "custom";

export type CustomLogic = "flag" | "highest" | "lowest" | "newest";

export interface ResolutionRule {
  id: string;
  entityType: string;
  fieldKey: string;
  strategy: RuleStrategy;
  sourcePriority?: string[];
  agreementTolerance?: number | null;
  flagDifferences?: boolean;
  customLogic?: CustomLogic;
  updatedAt: string;
  updatedBy: string;
}

export interface RecomputeStatus { state: "idle" | "recomputing" | "complete" | "failed"; lastChangedAt: string | null }

export interface ReconciliationAuditEntry {
  kind: "rule" | "override";
  change: "created" | "updated" | "deleted" | "set" | "removed";
  entityType: string;
  fieldKey: string;
  source: string | null;
  reason: string | null;
  by: string;
  at: string;
}
