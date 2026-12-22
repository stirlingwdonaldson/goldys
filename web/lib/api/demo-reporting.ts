import "server-only";
import { addDays, venueToday, weekOf } from "@/lib/url-state/period";
import { weeklyReportWorkbook } from "@/lib/reports/weekly-report-export";
import { ApiError } from "./errors";
import { demoGuestGaps, demoReservationDay } from "./demo-guests";
import { DEMO_FORECAST_METRICS, demoForecastComparison, demoForecastDiagnostics } from "./demo-forecast";
import fields from "./weekly-report-fields.json";
import type {
  CompletenessSourceDay,
  CreateForecastInput,
  ForecastDay,
  ForecastDiagnosticsApi,
  ForecastRun,
  DataCompleteness,
  LabourDay,
  LabourPercent,
  LabourSummary,
  PendingLabour,
  StaffShift,
  StaffShifts,
  ReportingApi,
  CashApi,
  GuestsApi,
  SalesApi,
  StockApi,
  SalesAgreementDay,
  SourceFreshness,
  StockCoverForecast,
  WeeklyReport,
  WeeklyReportAssessment,
  WeeklyReportRow,
  WeeklyReportWeek,
  WeeklyTarget,
  WeeklyTargetEdit,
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
  gapWeek: string;
  wastageOutOfBandWeek: string;
}

export function demoGaps(today = venueToday()): DemoGaps {
  const gapWeek = addDays(weekOf(today).start, -14);
  return {
    salesMissing: [addDays(gapWeek, 2)],
    wagesMissing: [addDays(gapWeek, 3)],
    salesConflict: [addDays(gapWeek, 4)],
    gapWeek,
    wastageOutOfBandWeek: addDays(gapWeek, -7),
  };
}

export function demoNetSales(date: string, today = venueToday()): number | null {
  if (date >= today || demoGaps(today).salesMissing.includes(date)) return null;
  const trend = lastYearOf(date) ? 0.93 : 1;
  return Math.round(WEEKDAY_SALES[weekday(date)] * trend * (0.9 + hash(date) * 0.2));
}

export function demoUncostedWastageDay(today = venueToday()): string {
  return addDays(weekOf(today).start, -26);
}

export function demoWastagePercent(start: string, today = venueToday()): number {
  return start === demoGaps(today).wastageOutOfBandWeek ? 0.034 : 0.016 + hash(`x${start}`) * 0.007;
}

export function demoWastageValue(date: string, today = venueToday()): number | null {
  const sales = demoNetSales(date, today);
  if (sales === null || date === demoUncostedWastageDay(today)) return null;
  return Math.round(sales * demoWastagePercent(weekOf(date).start, today));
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

function seededSalesTarget(start: string, today: string): number {
  const lastYear = sum(Array.from({ length: 7 }, (_, day) => demoNetSales(addDays(start, day - 364), today))) ?? 0;
  return Math.round((lastYear * 1.06) / 500) * 500;
}

export const DEMO_TARGET_IDS = [
  "sales_target", "food_target", "beverage_target",
  "food_wastage_target_percent", "beverage_wastage_target_percent", "total_wastage_target_percent",
  "food_cogs_target_percent", "beverage_cogs_target_percent",
  "food_variance_target_min", "food_variance_target_max", "beverage_variance_target_min", "beverage_variance_target_max",
] as const;
const MONEY_TARGETS = new Set(["sales_target", "food_target", "beverage_target"]);
const DEMO_WORKBOOK = "DEMO KPI workbook";

type TargetEntry = WeeklyTarget & { recordedAt: number };
const shared = globalThis as typeof globalThis & { goldysDemoTargets?: Map<string, TargetEntry[]> };

function seedTargets(today: string): Map<string, TargetEntry[]> {
  const store = new Map<string, TargetEntry[]>(DEMO_TARGET_IDS.map(id => [id, []]));
  const add = (id: string, effectiveFrom: string, value: number) =>
    store.get(id)!.push({ id, value, effectiveFrom, source: DEMO_WORKBOOK, recordedAt: 0 });
  for (let monday = "2025-07-07"; monday <= "2027-06-28"; monday = addDays(monday, 7)) {
    if (monday >= "2026-08-03" && monday < "2026-09-07") continue;
    const total = seededSalesTarget(monday, today);
    add("sales_target", monday, total);
    add("food_target", monday, Math.round((total * FOOD_SHARE) / 100) * 100);
    add("beverage_target", monday, Math.round((total * BEV_SHARE) / 100) * 100);
  }
  for (const [id, value] of [
    ["food_wastage_target_percent", 0.005], ["beverage_wastage_target_percent", 0.0025], ["total_wastage_target_percent", WASTAGE_LIMIT],
    ["food_cogs_target_percent", 0.25], ["beverage_cogs_target_percent", 0.22],
    ["food_variance_target_min", -0.0025], ["food_variance_target_max", 0.0025],
    ["beverage_variance_target_min", -0.0025], ["beverage_variance_target_max", 0.0025],
  ] as const) add(id, "2025-07-07", value);
  add("food_cogs_target_percent", "2026-07-06", 0.27);
  return store;
}

function targets(today = venueToday()): Map<string, TargetEntry[]> {
  shared.goldysDemoTargets ??= seedTargets(today);
  return shared.goldysDemoTargets;
}

export function demoWeeklyTargets(week: string, today = venueToday()): WeeklyTarget[] {
  return [...targets(today).values()].flatMap(entries => {
    const effective = entries
      .filter(entry => entry.effectiveFrom <= week)
      .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom) || a.recordedAt - b.recordedAt)
      .at(-1);
    return effective ? [{ id: effective.id, value: effective.value, effectiveFrom: effective.effectiveFrom, source: effective.source }] : [];
  });
}

function invalidTargets(message: string): ApiError {
  return new ApiError("VALIDATION_FAILED", message, undefined, undefined, { status: 400, kind: "http" });
}

export function demoSaveWeeklyTargets(edit: WeeklyTargetEdit, today = venueToday()): WeeklyTarget[] {
  if (weekOf(edit.effectiveFrom).start !== edit.effectiveFrom) throw invalidTargets("Select a Monday between 2000 and 2100");
  const entries = Object.entries(edit.values);
  if (!entries.length || entries.some(([id]) => !(DEMO_TARGET_IDS as readonly string[]).includes(id))) throw invalidTargets("Choose recognised target fields");
  for (const [id, value] of entries) {
    if (!Number.isFinite(value) || Math.abs(value) > (MONEY_TARGETS.has(id) ? 9_999_999_999 : 1) || (value < 0 && !id.endsWith("_min"))) {
      throw invalidTargets(`Invalid target value for ${id}`);
    }
  }
  const merged = new Map(demoWeeklyTargets(edit.effectiveFrom, today).map(target => [target.id, target.value]));
  for (const [id, value] of entries) merged.set(id, value);
  for (const prefix of ["food_variance_target", "beverage_variance_target"]) {
    const min = merged.get(`${prefix}_min`), max = merged.get(`${prefix}_max`);
    if (min !== undefined && max !== undefined && min > max) throw invalidTargets("Minimum target must not exceed maximum");
  }
  const store = targets(today);
  const recordedAt = Date.now();
  for (const [id, value] of entries) {
    store.get(id)!.push({ id, value, effectiveFrom: edit.effectiveFrom, source: "Edited in Goldy's", recordedAt });
  }
  return demoWeeklyTargets(edit.effectiveFrom, today);
}

export function resetDemoTargets() {
  shared.goldysDemoTargets = undefined;
}

function targetValue(effective: WeeklyTarget[], id: string): number | null {
  return effective.find(target => target.id === id)?.value ?? null;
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
  const effective = demoWeeklyTargets(start, today);
  const target = targetValue(effective, "sales_target");
  const wastageLimit = targetValue(effective, "total_wastage_target_percent");
  const complete = dates[6] < today;
  const wastageDays = dates.map(date => demoWastageValue(date, today));
  const wastagePercent = complete && !wastageDays.includes(null) && !net.includes(null) ? demoWastagePercent(start, today) : null;
  const values: Record<string, Partial<WeeklyReportRow>> = {
    net_sales: { days: net, total: sum(net) },
    food_sales: { days: share(FOOD_SHARE), total: sum(share(FOOD_SHARE)) },
    beverage_sales: { days: share(BEV_SHARE), total: sum(share(BEV_SHARE)) },
    sales_target: { total: target },
    food_target: { total: targetValue(effective, "food_target") },
    beverage_target: { total: targetValue(effective, "beverage_target") },
    total_wastage: { days: wastageDays, total: sum(wastageDays) },
    total_wastage_percent: { days: dates.map((date, index) => wastageDays[index] === null || !net[index] ? null : (wastageDays[index] as number) / (net[index] as number)), total: wastagePercent },
    total_wastage_target_percent: { total: wastageLimit },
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
      : target === null ? { outcome: "UNAVAILABLE", reason: "NO_EFFECTIVE_TARGET" }
      : { outcome: salesTotal >= target ? "MEETS_TARGET" : "BELOW_TARGET", reason: null },
    total_wastage_percent: wastagePercent === null
      ? { outcome: "UNAVAILABLE", reason: null }
      : wastageLimit === null ? { outcome: "UNAVAILABLE", reason: "NO_EFFECTIVE_TARGET" }
      : { outcome: wastagePercent > wastageLimit ? "ABOVE_LIMIT" : "SOURCE_QUALIFIED", reason: null },
  };
  return {
    start,
    end: dates[6],
    dates,
    rows,
    assessments,
    targets: effective,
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

const DEMO_TEAMS = [
  { name: "1. FOH Managers", share: 0.1, rate: 38 },
  { name: "2. Bar", share: 0.17, rate: 31 },
  { name: "3. Floor", share: 0.15, rate: 30 },
  { name: "4. Bussy", share: 0.05, rate: 26 },
  { name: "5. Kitchen Managers", share: 0.1, rate: 40 },
  { name: "6. Kitchen", share: 0.24, rate: 33 },
  { name: "7. KP", share: 0.1, rate: 28 },
  { name: "8. Admin", share: 0.09, rate: 35 },
] as const;
const FOH_SHARE = 0.47;
const BOH_SHARE = 0.44;

export function demoLabourDays(date: string, today = venueToday()): LabourDay[] {
  if (demoGaps(today).wagesMissing.includes(date)) return [];
  const upcoming = date >= today;
  const wages = upcoming ? Math.round(WEEKDAY_SALES[weekday(date)] * 0.29 + 180) : demoWages(date, today);
  if (wages === null) return [];
  let left = wages;
  return DEMO_TEAMS.map((team, index) => {
    const cost = index === DEMO_TEAMS.length - 1 ? left : Math.round(wages * team.share);
    left -= cost;
    const worked = Math.round((cost / team.rate) * 4) / 4;
    const rostered = Math.round(worked * (0.93 + hash(`r${date}${team.name}`) * 0.12) * 4) / 4;
    return {
      date,
      department: team.name,
      scheduledHours: rostered,
      actualHours: upcoming ? null : worked,
      scheduledCost: Math.round(rostered * team.rate),
      actualCost: upcoming ? null : cost,
      authoritativeSource: "TANDA",
      hasConflict: false,
    };
  });
}

const DEMO_STAFF = ["Alex Demo", "Bailey Demo", "Casey Demo", "Drew Demo", "Ellis Demo", "Frankie Demo", "Gray Demo", "Harper Demo"] as const;

function demoTime(date: string, hour: number): string {
  return new Date(Date.parse(`${date}T00:00:00+11:00`) + Math.round(hour * 60) * 60_000).toISOString();
}

export function demoStaffShifts(from: string, to: string, today = venueToday()): StaffShifts {
  const shifts = datesOf(from, to).flatMap(date => demoLabourDays(date, today).flatMap((team, teamIndex) => {
    const upcoming = date >= today;
    const total = upcoming ? team.scheduledHours : team.actualHours;
    if (!total) return [];
    const people = Math.max(1, Math.round(total / 7));
    const shift = (index: number, patch: Partial<StaffShift> = {}): StaffShift => {
      const hours = total / people;
      const rosteredHours = (team.scheduledHours ?? 0) / people;
      const unpaid = hours > 5 ? 30 : 0;
      const start = 10 + (index % 3) * 3;
      const person = (teamIndex * 3 + index) % DEMO_STAFF.length;
      return {
        id: `demo:shift:${date}:${teamIndex}:${index}`, date, status: upcoming ? "ROSTERED" : "APPROVED", onLeave: false,
        staffRef: `demo:${person}`, staffName: DEMO_STAFF[person], department: team.department,
        start: demoTime(date, start), end: demoTime(date, start + hours + unpaid / 60), hours, paidBreakMinutes: 0, unpaidBreakMinutes: unpaid,
        breaks: unpaid ? [{ start: demoTime(date, start + 3), end: demoTime(date, start + 3.5), minutes: 30, paid: false }] : [],
        rosteredStart: upcoming ? null : demoTime(date, start), rosteredEnd: upcoming ? null : demoTime(date, start + rosteredHours + unpaid / 60),
        rosteredHours: upcoming ? null : rosteredHours, ...patch,
      };
    };
    const rows = Array.from({ length: people }, (_, index) => shift(index));
    if (date !== addDays(today, -1) || !["3. Floor", "6. Kitchen"].includes(team.department)) return rows;
    return [
      ...rows,
      shift(people, { status: "PENDING", staffName: null }),
      ...(team.department === "3. Floor" ? [shift(people + 1, { status: "PENDING", end: null, hours: null, rosteredStart: null, rosteredEnd: null, rosteredHours: null })] : []),
    ];
  }));
  return { from, to, shifts };
}

export function demoPendingLabour(from: string, to: string, today = venueToday()): PendingLabour[] {
  const byTeam = new Map<string, PendingLabour>();
  for (const shift of demoStaffShifts(from, to, today).shifts) {
    if (shift.status !== "PENDING" || !shift.department) continue;
    const key = `${shift.date} ${shift.department}`;
    const row = byTeam.get(key) ?? { date: shift.date, department: shift.department, shifts: 0, hours: null, openShifts: 0 };
    row.shifts += 1;
    if (shift.hours === null) row.openShifts += 1;
    else row.hours = (row.hours ?? 0) + shift.hours;
    byTeam.set(key, row);
  }
  return [...byTeam.values()];
}

export function demoLabourSummary(from: string, to: string, today = venueToday()): LabourSummary {
  const dates = datesOf(from, to);
  const wages = dates.map(date => demoWages(date, today));
  const sales = dates.map(date => demoNetSales(date, today));
  const complete = wages.every(value => value !== null) && sales.every(value => value !== null);
  const totalWages = sum(wages);
  const totalSales = sum(sales);
  const ratio = (share: number) => complete && totalWages !== null && totalSales ? (totalWages * share) / totalSales : null;
  const days = datesOf(from, addDays(to, 14)).flatMap(date => demoLabourDays(date, today));
  const inRange = days.filter(day => day.date <= to && day.date < today);
  const worked = sum(inRange.map(day => day.actualHours));
  const rostered = sum(inRange.map(day => day.scheduledHours));
  const covers = sum(dates.filter(date => date < today).map(date => WEEKDAY_BOOKED_COVERS[weekday(date)]));
  return {
    from,
    to,
    scheduledHours: rostered,
    actualHours: worked,
    labourCost: totalWages,
    variance: worked !== null && rostered !== null ? rostered - worked : null,
    hoursPerCover: worked !== null && covers ? worked / covers : null,
    labourCostPerCover: totalWages !== null && covers ? totalWages / covers : null,
    fohLabourCostPercent: ratio(FOH_SHARE),
    bohLabourCostPercent: ratio(BOH_SHARE),
    notices: ["DEMO data. Wages only; super and other employment costs excluded."],
    days,
    pending: demoPendingLabour(from, to, today),
  };
}

export function demoLabourPercent(from: string, to: string, today = venueToday()): LabourPercent {
  const days = datesOf(from, to).map(date => {
    const wages = demoWages(date, today);
    return {
      date,
      wages,
      fohWages: wages === null ? null : Math.round(wages * FOH_SHARE),
      bohWages: wages === null ? null : Math.round(wages * BOH_SHARE),
      netSales: demoNetSales(date, today),
    };
  });
  const paired = days.filter(day => day.wages !== null && day.netSales !== null);
  const total = (pick: (day: typeof days[number]) => number | null) => paired.length ? paired.reduce((sum, day) => sum + (pick(day) ?? 0), 0) : null;
  const sales = total(day => day.netSales);
  const share = (part: number | null) => part === null || !sales ? null : part / sales;
  return {
    from,
    to,
    labourPercent: share(total(day => day.wages)),
    fohPercent: share(total(day => day.fohWages)),
    bohPercent: share(total(day => day.bohWages)),
    wages: total(day => day.wages),
    netSales: sales,
    excludedDays: days.filter(day => !paired.includes(day)).map(day => day.date),
    days,
    pending: demoPendingLabour(from, to, today),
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
        || (source === "TANDA" && gaps.wagesMissing.includes(date))
        || (source === "OPENTABLE" && date === demoGuestGaps(today).missingDay);
      const held = source === "CTB" && date === addDays(today, -1);
      days.push(missing ? { source, date, status: "MISSING", reason: "No data received" }
        : held ? { source, date, status: "NEEDS_REVIEW", reason: "Held or needs review: INVOICE_IDENTITY_WITHHELD." }
        : { source, date, status: "COMPLETE", reason: "Delivered" });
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
  return { from, to, timezone: "Australia/Melbourne", generatedAt: new Date().toISOString(), sources: demoSourceFreshness(today), days, salesAgreement: agreement };
}

function demoSourceFreshness(today: string): SourceFreshness[] {
  const fresh = (source: string, lastRunAt: string, lastSuccessAt: string, flags: { stale?: boolean; signInNeeded?: boolean } = {}): SourceFreshness =>
    ({ source, lastRunAt, lastSuccessAt, stale: Boolean(flags.stale), signInNeeded: Boolean(flags.signInNeeded), capturedThrough: lastSuccessAt.slice(0, 10) });
  const lastNight = addDays(today, -1);
  return [
    fresh("LIGHTSPEED", `${lastNight}T19:02:00Z`, `${lastNight}T19:02:00Z`),
    fresh("TANDA", `${lastNight}T19:30:00Z`, `${addDays(today, -3)}T19:30:00Z`, { stale: true, signInNeeded: true }),
    fresh("CTB", `${lastNight}T20:05:00Z`, `${lastNight}T20:05:00Z`),
    fresh("OPENTABLE", `${lastNight}T18:46:00Z`, `${addDays(today, -3)}T18:45:00Z`, { stale: true }),
  ];
}

export type DemoStockCoverGap = "stocktake" | "forecast";

export function demoStockCover(horizonDays: number, today = venueToday(), gap?: DemoStockCoverGap): StockCoverForecast {
  const stocktakeDate = gap === "stocktake" ? null : addDays(today, -5);
  const items: StockCoverForecast["items"] = [
    { rank: 1, stockCode: "KEG-PALE", description: "Pale ale keg", supplierName: "Demo Brewing", onHandTodayPacks: 2, firstShortfallDate: addDays(today, 2), status: "SHORTFALL" },
    { rank: 2, stockCode: "CHIPS-12", description: "Shoestring chips", supplierName: "Demo Foods", onHandTodayPacks: 3, firstShortfallDate: addDays(today, 3), status: "SHORTFALL_OPEN_ORDER" },
    { rank: 3, stockCode: "PARMA-CHK", description: "Chicken breast", supplierName: "Demo Meats", onHandTodayPacks: 11, firstShortfallDate: null, status: "OK" },
    { rank: 4, stockCode: "LIME-KG", description: "Limes", supplierName: "Demo Produce", onHandTodayPacks: null, firstShortfallDate: null, status: "NO_COUNT" },
  ];
  return {
    asOf: today,
    horizonDays,
    modelVersion: gap === "forecast" ? null : "demo-1",
    stocktakeId: stocktakeDate ? 20261211 : null,
    stocktakeDate,
    notices: [
      "DEMO data.",
      ...(gap === "stocktake" ? ["No complete stocktake in the last 120 days; expected on hand is unavailable"] : []),
      ...(gap === "forecast" ? ["The forecasting service is unavailable; usage forecasts are not shown"] : []),
    ],
    items: gap === "stocktake" ? items.map(item => ({ ...item, onHandTodayPacks: null, firstShortfallDate: null, status: "NO_COUNT" }))
      : gap === "forecast" ? items.map(item => ({ ...item, firstShortfallDate: null, status: item.status === "NO_COUNT" ? "NO_COUNT" : "NO_FORECAST" }))
      : items,
  };
}

const FORECAST_HORIZON = 90;
const DEMO_PUBLIC_HOLIDAYS: Record<string, string> = { "12-25": "Christmas Day", "12-26": "Boxing Day", "01-01": "New Year's Day", "01-26": "Australia Day" };
const DEMO_BOOKING_DAYS = 10;
const DEMO_WEATHER_DAYS = 7;

function demoSchoolHoliday(monthDay: string): boolean {
  return monthDay >= "12-19" || monthDay <= "01-27" || (monthDay >= "04-04" && monthDay <= "04-19");
}

function demoUniInSession(monthDay: string): boolean {
  return (monthDay >= "03-01" && monthDay <= "06-07") || (monthDay >= "07-21" && monthDay <= "11-08");
}

export function demoForecastSeries(historyTo: string, horizonDays: number): ForecastDay[] {
  return Array.from({ length: horizonDays }, (_, index) => {
    const date = addDays(historyTo, index + 1);
    const median = Math.round(WEEKDAY_SALES[weekday(date)] * (1.02 + index * 0.0004) * (0.96 + hash(`f${date}`) * 0.08));
    const spread = 0.07 + index * 0.0009;
    const monthDay = date.slice(5);
    const holiday = DEMO_PUBLIC_HOLIDAYS[monthDay] ?? null;
    const finalCovers = Math.round(WEEKDAY_BOOKED_COVERS[weekday(date)] * (0.94 + hash(`c${date}`) * 0.12));
    const booked = index < DEMO_BOOKING_DAYS && index !== 3;
    const weather = index < DEMO_WEATHER_DAYS;
    return {
      date,
      median,
      p10: Math.round(median * (1 - spread)),
      p90: Math.round(median * (1 + spread)),
      food: Math.round(median * FOOD_SHARE),
      bev: Math.round(median * BEV_SHARE),
      baseline: Math.round(WEEKDAY_SALES[weekday(date)]),
      bookedCovers: booked ? finalCovers : null,
      observedBookedCovers: booked ? Math.round(finalCovers * Math.max(0.2, 0.9 - index * 0.07)) : null,
      publicHoliday: holiday !== null,
      publicHolidayName: holiday,
      publicHolidayEve: DEMO_PUBLIC_HOLIDAYS[addDays(date, 1).slice(5)] !== undefined,
      dayAfterPublicHoliday: DEMO_PUBLIC_HOLIDAYS[addDays(date, -1).slice(5)] !== undefined,
      schoolHoliday: demoSchoolHoliday(monthDay),
      uniInSession: demoUniInSession(monthDay),
      serviceTempMaxC: weather ? Math.round(22 + hash(`t${date}`) * 12) : null,
      serviceRainMm: weather ? Math.round(hash(`r${date}`) * 60) / 10 : null,
      weatherSource: weather ? "demo" : null,
    };
  });
}

const DEMO_FORECAST_GAPS = [
  "Net sales: 1 day missing (25 Dec 2025)",
  "Missing days are left out of the forecast, not counted as zero.",
];
const DEMO_FORECAST_MODEL_NOTES = [
  "Bookings and weather after the next few days aren't known yet, so later weeks lean on past trading alone.",
];

function demoForecastRun(id: string, input: CreateForecastInput, today: string, createdAt: string, beatsBaseline = true): ForecastRun {
  const historyTo = addDays(today, -1);
  return {
    id,
    status: "SUCCEEDED",
    targetMetric: input.target,
    historyFrom: input.historyFrom,
    historyTo,
    notices: [...DEMO_FORECAST_GAPS, ...DEMO_FORECAST_MODEL_NOTES],
    dataGaps: DEMO_FORECAST_GAPS,
    modelNotes: DEMO_FORECAST_MODEL_NOTES,
    horizonDays: input.horizonDays,
    createdAt,
    series: demoForecastSeries(historyTo, input.horizonDays),
    errorMessage: null,
    diagnostics: demoForecastDiagnostics(historyTo, date => demoNetSales(date, today), beatsBaseline),
    covariates: input.covariates,
    modelVersion: "timesfm-2.5",
  };
}

function demoPastForecastRuns(today: string): ForecastRun[] {
  const input = (madeOn: string): CreateForecastInput => ({ target: "sales.net", covariates: [], historyFrom: addDays(madeOn, -365), horizonDays: FORECAST_HORIZON });
  const older = addDays(today, -21);
  const failed = addDays(today, -35);
  const bare = addDays(today, -49);
  return [
    demoForecastRun("demo-forecast-past-1", input(older), older, `${addDays(older, -1)}T19:00:00Z`, false),
    { ...demoForecastRun("demo-forecast-past-2", input(failed), failed, `${addDays(failed, -1)}T19:00:00Z`),
      status: "FAILED", series: null, diagnostics: null, modelVersion: null, errorMessage: "The forecasting service didn't answer in time." },
    { ...demoForecastRun("demo-forecast-past-3", input(bare), bare, `${addDays(bare, -1)}T19:00:00Z`), diagnostics: null },
  ];
}

const forecastStore = globalThis as typeof globalThis & { goldysDemoForecastRuns?: ForecastRun[] };

export function demoForecastRuns(today = venueToday()): ForecastRun[] {
  forecastStore.goldysDemoForecastRuns ??= [demoForecastRun(
    "demo-forecast-1",
    { target: "sales.net", covariates: [], historyFrom: addDays(today, -365), horizonDays: FORECAST_HORIZON },
    today,
    `${addDays(today, -1)}T19:00:00Z`,
  ), ...demoPastForecastRuns(today)];
  return forecastStore.goldysDemoForecastRuns;
}

export function demoCreateForecastRun(input: CreateForecastInput, today = venueToday()): ForecastRun {
  if (!Number.isInteger(input.horizonDays) || input.horizonDays < 1 || input.horizonDays > FORECAST_HORIZON) {
    throw invalidTargets("horizon must be between 1 and 90 days");
  }
  const runs = demoForecastRuns(today);
  const run = demoForecastRun(`demo-forecast-${runs.length + 1}`, input, today, new Date().toISOString());
  runs.unshift(run);
  return run;
}

export function createDemoForecastApi(today = venueToday()): ForecastDiagnosticsApi {
  const find = (id: string) => {
    const run = demoForecastRuns(today).find(candidate => candidate.id === id);
    if (!run) throw new ApiError("NOT_FOUND", "No forecast run with that id.", undefined, undefined, { status: 404, kind: "http" });
    return run;
  };
  return {
    async getForecastRun(id) {
      return find(id);
    },
    async getForecastComparison(id) {
      const run = find(id);
      if (run.status !== "SUCCEEDED") throw new ApiError("VALIDATION_FAILED", "Only a finished forecast can be compared.", undefined, undefined, { status: 400, kind: "http" });
      return demoForecastComparison(run, date => demoNetSales(date, today), today);
    },
    async listForecastMetrics() {
      return DEMO_FORECAST_METRICS;
    },
  };
}

export function createDemoReportingApi(): Omit<ReportingApi, keyof SalesApi | keyof StockApi | keyof CashApi | keyof GuestsApi> {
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
    async downloadWeeklyReport(from, weeks) {
      const today = venueToday();
      const report = demoWeeklyReport(from, weeks, today);
      const weekToDate = report.to >= today;
      return {
        filename: `DEMO-Goldys-weekly-${report.from}-to-${report.to}${weekToDate ? "-Week-to-date" : ""}.xlsx`,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        base64: Buffer.from(weeklyReportWorkbook(report, true, weekToDate)).toString("base64"),
      };
    },
    async getWeeklyTargets(week) {
      if (weekOf(week).start !== week) throw invalidTargets("Select a Monday between 2000 and 2100");
      return demoWeeklyTargets(week);
    },
    async saveWeeklyTargets(edit) {
      return demoSaveWeeklyTargets(edit);
    },
    async getLabourSummary(from, to) {
      return demoLabourSummary(from, to);
    },
    async getLabourPercent(from, to) {
      return demoLabourPercent(from, to);
    },
    async getStaffShifts(from, to) {
      return demoStaffShifts(from, to);
    },
    async getDataCompleteness(from, to) {
      return demoDataCompleteness(from, to);
    },
    async getTopItemStockCover(horizonDays) {
      return demoStockCover(horizonDays);
    },
    async getReservationSummary(date) {
      return demoReservationDay(date);
    },
    async listForecastRuns() {
      return demoForecastRuns();
    },
    async createForecastRun(input) {
      return demoCreateForecastRun(input);
    },
  };
}
