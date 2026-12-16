import "server-only";
import { addDays, venueToday, weekOf } from "@/lib/url-state/period";
import { weeklyReportWorkbook } from "@/lib/reports/weekly-report-export";
import { ApiError } from "./errors";
import fields from "./weekly-report-fields.json";
import type {
  CompletenessSourceDay,
  DataCompleteness,
  LabourSummary,
  ReportingApi,
  ReservationSummary,
  SalesAgreementDay,
  StockCoverForecast,
  WeeklyReport,
  WeeklyReportAssessment,
  WeeklyReportRow,
  WeeklyReportWeek,
} from "./types";

const WEEKDAY_SALES = [6200, 7100, 9400, 10800, 19600, 28800, 15400];
const WEEKDAY_BOOKED_COVERS = [38, 44, 61, 72, 138, 186, 112];
const FOOD_SHARE = 0.42;
const BEV_SHARE = 0.55;
const WASTAGE_LIMIT = 0.025;

function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

function weekday(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

function lastYearOf(iso: string): boolean {
  return iso < addDays(venueToday(), -300);
}

export interface DemoGaps {
  salesMissing: string[];
  wagesMissing: string[];
  salesConflict: string[];
  wastageOutOfBandWeek: string;
}

export function demoGaps(today = venueToday()): DemoGaps {
  const gapWeek = addDays(weekOf(today).start, -14);
  return {
    salesMissing: [addDays(gapWeek, 2)],
    wagesMissing: [addDays(gapWeek, 3)],
    salesConflict: [addDays(gapWeek, 4)],
    wastageOutOfBandWeek: gapWeek,
  };
}

export function demoNetSales(date: string, today = venueToday()): number | null {
  if (date >= today || demoGaps(today).salesMissing.includes(date)) return null;
  const trend = lastYearOf(date) ? 0.93 : 1;
  return Math.round(WEEKDAY_SALES[weekday(date)] * trend * (0.9 + hash(date) * 0.2));
}

function demoWages(date: string, today: string): number | null {
  if (date >= today || demoGaps(today).wagesMissing.includes(date)) return null;
  const sales = demoNetSales(date, today) ?? WEEKDAY_SALES[weekday(date)];
  return Math.round(sales * (0.26 + hash(`w${date}`) * 0.06) + 180);
}

function sum(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}

function datesOf(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

function weeklyTarget(start: string, today: string): number {
  const lastYear = sum(Array.from({ length: 7 }, (_, day) => demoNetSales(addDays(start, day - 364), today))) ?? 0;
  return Math.round((lastYear * 1.06) / 500) * 500;
}

function row(id: string, patch: Partial<WeeklyReportRow>): WeeklyReportRow {
  const field = fields.find(f => f.id === id)!;
  return {
    id: field.id,
    section: field.section,
    label: field.label,
    unit: field.unit as WeeklyReportRow["unit"],
    days: patch.days ?? field.days ?? Array(7).fill(null),
    total: patch.total === undefined ? field.total ?? null : patch.total,
    status: patch.status ?? (field.status as WeeklyReportRow["status"]),
    notes: patch.notes ?? field.notes,
  };
}

function demoWeek(start: string, today: string): WeeklyReportWeek {
  const dates = Array.from({ length: 7 }, (_, day) => addDays(start, day));
  const net = dates.map(date => demoNetSales(date, today));
  const share = (factor: number) => net.map(value => value === null ? null : Math.round(value * factor));
  const target = weeklyTarget(start, today);
  const complete = dates[6] < today;
  const wastagePercent = complete || net.some(value => value !== null)
    ? (start === demoGaps(today).wastageOutOfBandWeek ? 0.034 : 0.016 + hash(`x${start}`) * 0.007)
    : null;
  const values: Record<string, Partial<WeeklyReportRow>> = {
    net_sales: { days: net, total: sum(net) },
    food_sales: { days: share(FOOD_SHARE), total: sum(share(FOOD_SHARE)) },
    beverage_sales: { days: share(BEV_SHARE), total: sum(share(BEV_SHARE)) },
    sales_target: { total: target },
    food_target: { total: Math.round(target * FOOD_SHARE) },
    beverage_target: { total: Math.round(target * BEV_SHARE) },
    total_wastage_percent: { total: wastagePercent },
    total_wastage_target_percent: { total: WASTAGE_LIMIT },
  };
  const rows = fields.map(field => {
    const patch = values[field.id];
    if (!patch) return row(field.id, {});
    return row(field.id, {
      days: patch.days ?? Array(7).fill(null),
      total: patch.total ?? null,
      status: patch.total === null || patch.total === undefined ? "UNAVAILABLE" : "QUALIFIED",
      notes: ["DEMO data."],
    });
  });
  const salesTotal = sum(net);
  const assessments: Record<string, WeeklyReportAssessment> = {
    net_sales: !complete || salesTotal === null
      ? { outcome: "WITHHELD", reason: "INCOMPLETE_EVIDENCE" }
      : { outcome: salesTotal >= target ? "MEETS_TARGET" : "BELOW_TARGET", reason: null },
    total_wastage_percent: wastagePercent === null
      ? { outcome: "UNAVAILABLE", reason: null }
      : { outcome: wastagePercent > WASTAGE_LIMIT ? "ABOVE_LIMIT" : "SOURCE_QUALIFIED", reason: null },
  };
  return {
    start,
    end: dates[6],
    dates,
    rows,
    assessments,
    targets: [
      { id: "sales_target", value: target, effectiveFrom: start, source: "DEMO" },
      { id: "total_wastage_target_percent", value: WASTAGE_LIMIT, effectiveFrom: start, source: "DEMO" },
    ],
    wastage: { lines: 0, valuedLines: 0, value: null, reasonCoverageLines: null, reasonCoverageValue: null, reasons: [] },
    stockCounts: [],
  };
}

export function demoWeeklyReport(from: string, weeks: number, today = venueToday()): WeeklyReport {
  if (weekday(from) !== 0 || !Number.isInteger(weeks) || weeks < 1 || weeks > 13) {
    throw new ApiError("VALIDATION_FAILED", "Select a Monday and between 1 and 13 weeks.", undefined, undefined,
      { status: 400, kind: "http" });
  }
  const list = Array.from({ length: weeks }, (_, index) => demoWeek(addDays(from, index * 7), today));
  return { from, to: list.at(-1)!.end, generatedAt: new Date().toISOString(), timezone: "Australia/Melbourne", weeks: list };
}

export function demoLabourSummary(from: string, to: string, today = venueToday()): LabourSummary {
  const dates = datesOf(from, to);
  const wages = dates.map(date => demoWages(date, today));
  const sales = dates.map(date => demoNetSales(date, today));
  const complete = wages.every(value => value !== null) && sales.every(value => value !== null);
  const totalWages = sum(wages);
  const totalSales = sum(sales);
  const ratio = (share: number) => complete && totalWages !== null && totalSales ? (totalWages * share) / totalSales : null;
  return {
    from,
    to,
    scheduledHours: null,
    actualHours: null,
    labourCost: totalWages,
    variance: null,
    hoursPerCover: null,
    labourCostPerCover: null,
    fohLabourCostPercent: ratio(0.47),
    bohLabourCostPercent: ratio(0.44),
    labourPercent: ratio(1),
    notices: ["DEMO data. Wages only; super and other employment costs excluded."],
  };
}

export function demoDataCompleteness(from: string, to: string, today = venueToday()): DataCompleteness {
  const gaps = demoGaps(today);
  const days: CompletenessSourceDay[] = [];
  const agreement: SalesAgreementDay[] = [];
  for (const date of datesOf(from, to)) {
    if (date >= today) continue;
    for (const source of ["LIGHTSPEED", "TANDA", "CTB", "OPENTABLE"]) {
      const missing = (source === "LIGHTSPEED" && gaps.salesMissing.includes(date))
        || (source === "TANDA" && gaps.wagesMissing.includes(date));
      days.push({ source, date, status: missing ? "MISSING" : "COMPLETE", reason: missing ? "No data received" : "Delivered" });
    }
    const net = demoNetSales(date, today);
    const conflict = gaps.salesConflict.includes(date);
    agreement.push({
      date,
      lightspeed: net,
      ctb: net === null ? null : conflict ? net - 412 : net,
      difference: conflict ? 412 : 0,
      tolerance: 5,
      conflict,
    });
  }
  return { from, to, timezone: "Australia/Melbourne", generatedAt: new Date().toISOString(), sources: [], days, salesAgreement: agreement };
}

export function demoReservationSummary(date: string): ReservationSummary {
  const trend = lastYearOf(date) ? 0.94 : 1;
  const bookedCovers = Math.round(WEEKDAY_BOOKED_COVERS[weekday(date)] * trend * (0.88 + hash(`c${date}`) * 0.24));
  const bookings = Math.round(bookedCovers / 3.1);
  return { date, bookings, attended: 0, covers: 0, bookedCovers, expectedBookings: bookings, cancelled: 0, noShows: 0, walkIns: 0 };
}

export function demoStockCover(horizonDays: number, today = venueToday()): StockCoverForecast {
  return {
    asOf: today,
    horizonDays,
    notices: ["DEMO data."],
    items: [
      { rank: 1, stockCode: "KEG-PALE", description: "Pale ale keg", supplierName: "Demo Brewing", onHandTodayPacks: 2, firstShortfallDate: addDays(today, 2), status: "SHORTFALL" },
      { rank: 2, stockCode: "CHIPS-12", description: "Shoestring chips", supplierName: "Demo Foods", onHandTodayPacks: 3, firstShortfallDate: addDays(today, 3), status: "SHORTFALL_OPEN_ORDER" },
      { rank: 3, stockCode: "PARMA-CHK", description: "Chicken breast", supplierName: "Demo Meats", onHandTodayPacks: 11, firstShortfallDate: null, status: "OK" },
    ],
  };
}

export function createDemoReportingApi(): ReportingApi {
  return {
    async getWeeklyReport(from, weeks) {
      return demoWeeklyReport(from, weeks);
    },
    async createWeeklyReportWorkbook(from, weeks) {
      const report = demoWeeklyReport(from, weeks);
      const bytes = weeklyReportWorkbook(report, true);
      return {
        filename: `DEMO-Goldys-weekly-${report.from}-to-${report.to}.xlsx`,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        base64: Buffer.from(bytes).toString("base64"),
        sha256: "",
      };
    },
    async getLabourSummary(from, to) {
      return demoLabourSummary(from, to);
    },
    async getDataCompleteness(from, to) {
      return demoDataCompleteness(from, to);
    },
    async getTopItemStockCover(horizonDays) {
      return demoStockCover(horizonDays);
    },
    async getReservationSummary(date) {
      return demoReservationSummary(date);
    },
  };
}
