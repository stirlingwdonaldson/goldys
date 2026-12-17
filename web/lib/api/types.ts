import type { CurrentUser } from "./auth-schema";

export type { CurrentUser } from "./auth-schema";

export interface LoginInput {
  email: string;
  password: string;
}

export interface Api extends ReportingApi {
  currentUser(): Promise<CurrentUser | null>;
  login(input: LoginInput): Promise<CurrentUser>;
  logout(): Promise<void>;
}

export interface ReportingApi extends SalesApi {
  getWeeklyReport(from: string, weeks: number): Promise<WeeklyReport>;
  createWeeklyReportWorkbook(from: string, weeks: number): Promise<WeeklyReportWorkbook>;
  getLabourSummary(from: string, to: string): Promise<LabourSummary>;
  getDataCompleteness(from: string, to: string): Promise<DataCompleteness>;
  getTopItemStockCover(horizonDays: number): Promise<StockCoverForecast>;
  getReservationSummary(date: string): Promise<ReservationSummary | null>;
  getWeeklyTargets(week: string): Promise<WeeklyTarget[]>;
  saveWeeklyTargets(edit: WeeklyTargetEdit): Promise<WeeklyTarget[]>;
  listForecastRuns(): Promise<ForecastRun[]>;
  createForecastRun(input: CreateForecastInput): Promise<ForecastRun>;
}

export interface SalesApi {
  getTopSellers(from: string, to: string, limit: number): Promise<TopSellersResult>;
  getSaleItemMix(from: string, to: string): Promise<SaleItemMix[]>;
  getDeletedSaleTotals(from: string, to: string): Promise<DeletedSaleDay[]>;
  listSaleItems(filter: RecordFilter, page: number, size: number): Promise<DataPage<SaleItemRow>>;
  listPayments(filter: RecordFilter, page: number, size: number): Promise<DataPage<PaymentRow>>;
  listDeletedSales(filter: RecordFilter, page: number, size: number): Promise<DataPage<DeletedSaleRow>>;
}

export type Amount = number | string | null;

export interface DataPage<T> { items: T[]; total: number; page: number; size: number }

export interface RecordFilter { from: string; to: string; saleNumber?: string }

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
}

export interface PaymentRow {
  tradingDate: string;
  saleNumber: string;
  paymentTypeName: string | null;
  amount: Amount;
  tip: Amount;
  surcharge: Amount;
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
}

export type ForecastRunStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";

export interface ForecastDay {
  date: string;
  median: number | null;
  p10: number | null;
  p90: number | null;
  food: number | null;
  bev: number | null;
}

export interface ForecastDiagnostics {
  reliable: boolean | null;
  beatsBaseline: boolean | null;
  warnings: string[] | null;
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
  labourPercent?: number | null;
  notices?: string[];
  days?: LabourDay[];
}

export type CompletenessDayStatus = "COMPLETE" | "EMPTY" | "NEEDS_REVIEW" | "FAILED" | "MISSING" | "IN_PROGRESS" | "NOT_EXPECTED";

export interface CompletenessSourceDay {
  source: string;
  date: string;
  status: CompletenessDayStatus;
  reason: string;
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
  attended: number;
  covers: number;
  bookedCovers: number;
  expectedBookings: number;
  cancelled: number;
  noShows: number;
  walkIns: number;
}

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
  items: StockCoverItem[];
  notices: string[];
}
