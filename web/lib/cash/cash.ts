import type { Figure } from "@/components/metrics/figure";
import type {
  Amount,
  DataPage,
  DeletedSaleDay,
  PaymentImportQualification,
  PaymentMix,
  PaymentRow,
  PlatformFigureComparison,
  RecordSort,
  ReportingApi,
  SaleItemMix,
} from "@/lib/api/types";
import { amount, chartWeeks, datesOf, dayList, load, map, salesWindow, type Loaded, type SalesWindow } from "@/lib/sales/sales";
import { addDays, weekOf, type Period } from "@/lib/url-state/period";
import type { CashTab, Scope } from "@/lib/url-state/parsers";

export const CASH_SCOPE = "Takings aren't split by Food and Bev";
export const COUNTED_SOURCE = "Counted at close in Lightspeed";
export const PAYMENTS_PAGE_SIZE = 25;
export const TENDER_LINES = 4;

export interface CashHeadline {
  label: string;
  unit: "currency" | "percent";
  figure: Figure;
  qualification?: string;
  note?: { text: string; href?: string };
  precise?: boolean;
}

export interface Close { number: string; date: string; counted: number | null; recorded: number | null; variance: number | null }

export interface Tender { name: string; amount: number | null; tip: number | null; count: number }

export interface Settlement {
  sales: number | null;
  payments: number | null;
  difference: number | null;
  deleted: { count: number; value: number | null };
  hasConflict: boolean;
  coverageGap: string[];
}

export interface CashDay {
  date: string;
  sales: number | null;
  payments: number | null;
  difference: number | null;
  closes: number;
  counted: number | null;
  recorded: number | null;
  variance: number | null;
}

export interface ImportIssueDay { date: string; count: number; status: "partial" | "missing" }

export interface CashModel {
  window: SalesWindow;
  headlines: CashHeadline[];
  chart: Loaded<{ week: string; variance: number | null }[]>;
  chartFrom: string;
  tenders: Loaded<Tender[]>;
  mixByDay: Loaded<{ days: string[]; tenders: string[]; amounts: (number | null)[][] }>;
  settlement: Loaded<Settlement>;
  takings: { counted: number | null; recorded: number | null };
  closes: Loaded<Close[]>;
  days: Loaded<CashDay[]>;
  noClose: string[];
  varianceCloses: Close[];
  importIssues: ImportIssueDay[];
  undatedImportRows: number;
  paymentTypes: string[];
  payments: Loaded<DataPage<PaymentRow>> | null;
}

export function sumAmounts(values: readonly Amount[]): number | null {
  if (values.length === 0) return null;
  let units = 0;
  for (const value of values) {
    const number = amount(value);
    if (number === null) return null;
    units += Math.round(number * 10_000);
    if (!Number.isSafeInteger(units)) return null;
  }
  return units / 10_000;
}

function cents(value: number | null): number | null {
  if (value === null) return null;
  const units = Math.round(value * 10_000);
  const rounded = Math.round(Math.abs(units) / 100);
  return rounded === 0 ? 0 : Math.sign(units) * rounded;
}

export async function loadQualifiedPaymentMix(api: Pick<ReportingApi, "getPaymentMix" | "getPaymentImportQualification">, from: string, to: string) {
  const before = await api.getPaymentImportQualification(from, to);
  const mix = await api.getPaymentMix(from, to);
  const after = await api.getPaymentImportQualification(from, to);
  return { mix, qualification: before.unresolvedRows > 0 ? before : after };
}

export function importIssueDays(qualification: Pick<PaymentImportQualification, "days">, mix: readonly Pick<PaymentMix, "tradingDate">[]): ImportIssueDay[] {
  const accepted = new Set(mix.map(row => row.tradingDate));
  return qualification.days.map(day => ({ ...day, status: accepted.has(day.date) ? "partial" : "missing" }));
}

export function tenders(mix: readonly PaymentMix[]): Tender[] {
  const groups = new Map<string, PaymentMix[]>();
  for (const row of mix) groups.set(row.paymentTypeName, [...(groups.get(row.paymentTypeName) ?? []), row]);
  return [...groups].map(([name, rows]) => ({
    name,
    amount: sumAmounts(rows.map(row => row.amount)),
    tip: sumAmounts(rows.map(row => row.tip)),
    count: rows.reduce((sum, row) => sum + row.count, 0),
  })).sort((a, b) => (b.amount ?? -Infinity) - (a.amount ?? -Infinity));
}

export function settlement(saleItemMix: readonly SaleItemMix[], paymentMix: readonly PaymentMix[], deletedTotals: readonly DeletedSaleDay[]): Settlement {
  const salesCents = cents(sumAmounts(saleItemMix.map(row => row.amount)));
  const paymentCents = cents(sumAmounts(paymentMix.map(row => row.amount)));
  const saleDates = new Set(saleItemMix.map(row => row.tradingDate));
  const paymentDates = new Set(paymentMix.map(row => row.tradingDate));
  return {
    sales: salesCents === null ? null : salesCents / 100,
    payments: paymentCents === null ? null : paymentCents / 100,
    difference: salesCents === null || paymentCents === null ? null : (paymentCents - salesCents) / 100,
    deleted: {
      count: deletedTotals.reduce((count, day) => count + day.count, 0),
      value: sumAmounts(deletedTotals.map(day => day.totalIncTax)),
    },
    hasConflict: [...saleItemMix, ...paymentMix, ...deletedTotals].some(row => row.hasConflict),
    coverageGap: [...new Set([...saleDates, ...paymentDates])].filter(date => !saleDates.has(date) || !paymentDates.has(date)).sort(),
  };
}

export function closesOf(figures: readonly PlatformFigureComparison[]): Close[] {
  const closes = new Map<string, Close>();
  for (const figure of figures) {
    if (figure.source !== "LIGHTSPEED_PORTAL" || figure.report !== "reconciliation" || !figure.scope.startsWith("close:")) continue;
    const key = `${figure.scope}|${figure.periodStart}`;
    const close = closes.get(key) ?? { number: figure.scope.slice(6), date: figure.periodStart, counted: null, recorded: null, variance: null };
    const value = amount(figure.platformValue);
    if (figure.metric === "takings-counted") close.counted = value;
    if (figure.metric === "takings-recorded") close.recorded = value;
    if (figure.metric === "takings-variance") close.variance = value;
    closes.set(key, close);
  }
  return [...closes.values()].map(close => ({
    ...close,
    variance: close.variance ?? (close.counted !== null && close.recorded !== null ? Math.round((close.counted - close.recorded) * 100) / 100 : null),
  })).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
}

function total(values: readonly (number | null)[]): number | null {
  return values.length && values.every(value => value !== null) ? Math.round(values.reduce<number>((sum, value) => sum + (value ?? 0), 0) * 100) / 100 : null;
}

export function cashDays(dates: readonly string[], saleItemMix: readonly SaleItemMix[], paymentMix: readonly PaymentMix[], closes: readonly Close[]): CashDay[] {
  return dates.map(date => {
    const day = settlement(saleItemMix.filter(row => row.tradingDate === date), paymentMix.filter(row => row.tradingDate === date), []);
    const own = closes.filter(close => close.date === date);
    return {
      date,
      sales: day.sales,
      payments: day.payments,
      difference: day.difference,
      closes: own.length,
      counted: own.length ? total(own.map(close => close.counted)) : null,
      recorded: own.length ? total(own.map(close => close.recorded)) : null,
      variance: own.length ? total(own.map(close => close.variance)) : null,
    };
  });
}

export function cashHeadlines({ window, scope, closes, noClose, mix, importIssues, settled }: {
  window: SalesWindow; scope: Scope; closes: Loaded<Close[]>; noClose: string[];
  mix: Loaded<PaymentMix[]>; importIssues: ImportIssueDay[]; settled: Loaded<Settlement>;
}): CashHeadline[] {
  const variance: CashHeadline = { label: "Takings variance", unit: "currency", qualification: "Counted − recorded", figure: { kind: "loading" } };
  const percent: CashHeadline = { label: "Cash variance %", unit: "percent", precise: true, figure: { kind: "loading" }, note: { text: "No target set", href: "/plan/targets" } };
  const payments: CashHeadline = { label: "POS payments", unit: "currency", qualification: "Incl. GST", figure: { kind: "loading" } };
  const versus: CashHeadline = { label: "Payments vs sales", unit: "currency", qualification: "Payments − sales rung", figure: { kind: "loading" } };
  const all = [variance, percent, payments, versus];
  if (scope !== "both") return all.map(headline => ({ ...headline, note: undefined, figure: { kind: "missing", reason: CASH_SCOPE } }));
  if (!window.cutoff) return all.map(headline => ({ ...headline, note: undefined, figure: { kind: "missing", reason: "No trading day has finished yet" } }));

  const closeNote = noClose.length ? { kind: "partial" as const, text: `No close dated ${dayList(noClose)}` } : undefined;
  if (closes.kind !== "ok") {
    const figure: Figure = closes.kind === "denied" ? { kind: "denied", what: "Lightspeed's closing reports" } : { kind: "missing", reason: "Lightspeed's closing reports couldn't be loaded" };
    variance.figure = figure;
    percent.figure = figure;
  } else {
    const summed = total(closes.value.map(close => close.variance));
    const recorded = total(closes.value.map(close => close.recorded));
    if (!closes.value.length) {
      variance.figure = { kind: "missing", reason: "No register closes from Lightspeed in this period" };
      percent.figure = variance.figure;
    } else {
      variance.figure = summed === null ? { kind: "missing", reason: "A close has no variance" } : { kind: "value", value: summed, note: closeNote };
      percent.figure = summed === null || !recorded ? { kind: "missing", reason: "Needs counted and recorded takings for every close" } : { kind: "value", value: (summed / recorded) * 100, note: closeNote };
      variance.note = { text: COUNTED_SOURCE };
    }
  }

  const importNote = importIssues.length ? { kind: "partial" as const, text: `Payment import issues on ${dayList(importIssues.map(day => day.date))}` } : undefined;
  if (mix.kind !== "ok") {
    payments.figure = mix.kind === "denied" ? { kind: "denied", what: "payments" } : { kind: "missing", reason: "Payments couldn't be loaded" };
  } else {
    const paid = sumAmounts(mix.value.map(row => row.amount));
    const tips = sumAmounts(mix.value.map(row => row.tip));
    payments.figure = paid === null ? { kind: "missing", reason: "No payments in this period" } : { kind: "value", value: paid, note: importNote };
    if (tips !== null && paid !== null) payments.note = { text: `Tips ${tips.toLocaleString("en-AU", { style: "currency", currency: "AUD" })}, on top` };
  }

  if (settled.kind !== "ok") {
    versus.figure = settled.kind === "denied" ? { kind: "denied", what: "sales and payments" } : { kind: "missing", reason: "Sales or payments couldn't be loaded" };
  } else {
    const { difference, hasConflict, coverageGap } = settled.value;
    const note = hasConflict ? { kind: "conflict" as const, text: "Sources disagree on a day" }
      : coverageGap.length ? { kind: "partial" as const, text: `Sales or payments missing on ${dayList(coverageGap)}` }
      : importNote;
    versus.figure = difference === null ? { kind: "missing", reason: "Needs sales and payments" } : { kind: "value", value: difference, note };
  }
  return all;
}

export async function loadCash(api: ReportingApi, { period, scope, today, tab, page, paymentType, saleNumber = null, sort }: {
  period: Period; scope: Scope; today: string; tab: CashTab; page: number; paymentType: string | null; saleNumber?: string | null; sort?: RecordSort;
}): Promise<CashModel> {
  const window = salesWindow(period, today);
  const weeks = chartWeeks(window, today).filter(monday => addDays(monday, 6) < today);
  const cutoff = window.cutoff;
  const chartFrom = weeks[0] ?? weekOf(today).start;
  const chartTo = weeks.length ? addDays(weeks[weeks.length - 1], 6) : addDays(today, -1);
  const figuresFrom = cutoff && window.start < chartFrom ? window.start : chartFrom;
  const figuresTo = cutoff && cutoff > chartTo ? cutoff : chartTo;
  const [qualified, saleItemMix, deleted, figures, payments] = await Promise.all([
    cutoff ? load(loadQualifiedPaymentMix(api, window.start, cutoff)) : Promise.resolve(null),
    cutoff ? load(api.getSaleItemMix(window.start, cutoff)) : Promise.resolve(null),
    cutoff ? load(api.getDeletedSaleTotals(window.start, cutoff)) : Promise.resolve(null),
    load(api.getPlatformFigures(figuresFrom, figuresTo)),
    tab === "payments" && cutoff
      ? load(api.listPayments({ from: window.start, to: cutoff, ...(paymentType ? { paymentType } : {}), ...(saleNumber?.trim() ? { saleNumber: saleNumber.trim() } : {}) }, Math.max(0, page - 1), PAYMENTS_PAGE_SIZE, sort))
      : Promise.resolve(null),
  ]);
  const empty = <T,>(value: T): Loaded<T> => ({ kind: "ok", value });
  const mix: Loaded<PaymentMix[]> = qualified ? map(qualified, value => value.mix) : empty([]);
  const items: Loaded<SaleItemMix[]> = saleItemMix ?? empty([]);
  const deletedTotals: Loaded<DeletedSaleDay[]> = deleted ?? empty([]);
  const allCloses = map(figures, closesOf);
  const closes = map(allCloses, list => cutoff ? list.filter(close => close.date >= window.start && close.date <= cutoff) : []);
  const dates = cutoff ? datesOf(window.start, cutoff) : [];
  const importIssues = qualified?.kind === "ok" ? importIssueDays(qualified.value.qualification, qualified.value.mix) : [];
  const paidDays = new Set(mix.kind === "ok" ? mix.value.map(row => row.tradingDate) : []);
  const closedDays = new Set(closes.kind === "ok" ? closes.value.map(close => close.date) : []);
  const noClose = closes.kind === "ok" ? dates.filter(date => paidDays.has(date) && !closedDays.has(date)) : [];
  const settled: Loaded<Settlement> = items.kind !== "ok" ? items : mix.kind !== "ok" ? mix : deletedTotals.kind !== "ok" ? deletedTotals
    : { kind: "ok", value: settlement(items.value, mix.value, deletedTotals.value) };
  const tenderList = map(mix, tenders);
  const shown = tenderList.kind === "ok" ? tenderList.value.slice(0, TENDER_LINES).map(tender => tender.name) : [];
  const rest = tenderList.kind === "ok" && tenderList.value.length > TENDER_LINES;
  return {
    window,
    headlines: cashHeadlines({ window, scope, closes, noClose, mix, importIssues, settled }),
    chart: map(allCloses, list => weeks.map(monday => {
      const own = list.filter(close => close.date >= monday && close.date <= addDays(monday, 6));
      return { week: monday, variance: own.length ? total(own.map(close => close.variance)) : null };
    })),
    chartFrom,
    tenders: tenderList,
    mixByDay: map(mix, rows => {
      const names = rest ? [...shown, "Other"] : shown;
      return {
        days: dates,
        tenders: names,
        amounts: dates.map(date => names.map(name => sumAmounts(rows.filter(row => row.tradingDate === date && (name === "Other" ? !shown.includes(row.paymentTypeName) : row.paymentTypeName === name)).map(row => row.amount)))),
      };
    }),
    settlement: settled,
    takings: {
      counted: closes.kind === "ok" && closes.value.length ? total(closes.value.map(close => close.counted)) : null,
      recorded: closes.kind === "ok" && closes.value.length ? total(closes.value.map(close => close.recorded)) : null,
    },
    closes,
    days: items.kind !== "ok" ? items : mix.kind !== "ok" ? mix : closes.kind !== "ok" ? closes : { kind: "ok", value: cashDays(dates, items.value, mix.value, closes.value) },
    noClose,
    varianceCloses: closes.kind === "ok" ? closes.value.filter(close => close.variance !== null && Math.abs(close.variance) >= 0.05) : [],
    importIssues,
    undatedImportRows: qualified?.kind === "ok" ? qualified.value.qualification.undatedRows : 0,
    paymentTypes: tenderList.kind === "ok" ? tenderList.value.map(tender => tender.name) : [],
    payments,
  };
}
