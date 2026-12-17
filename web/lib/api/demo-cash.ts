import "server-only";
import { addDays, venueToday, weekOf } from "@/lib/url-state/period";
import { demoSalesRung } from "./demo-sales";
import type { CashApi, PaymentImportQualification, PaymentMix, PlatformFigureComparison } from "./types";

const TENDERS: { name: string; share: number }[] = [
  { name: "Card", share: 0.71 },
  { name: "Cash", share: 0.14 },
  { name: "Amex", share: 0.07 },
  { name: "Gift card", share: 0.05 },
  { name: "Account", share: 0.03 },
];
const REGISTERS = [{ share: 0.5 }, { share: 0.32 }, { share: 0.18 }];

function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function datesOf(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

export interface DemoCashGaps { importIssueDay: string; noCloseDay: string; shortDay: string; overpaidDay: string }

export function demoCashGaps(today = venueToday()): DemoCashGaps {
  const monday = weekOf(today).start;
  return {
    importIssueDay: addDays(monday, -9),
    noCloseDay: addDays(monday, -5),
    shortDay: addDays(monday, -3),
    overpaidDay: addDays(monday, -10),
  };
}

export function demoPaymentsTotal(date: string, today = venueToday()): number | null {
  const rung = demoSalesRung(date, today);
  if (rung === null) return null;
  return date === demoCashGaps(today).overpaidDay ? round2(rung + 36.5) : rung;
}

export function demoPaymentMix(from: string, to: string, today = venueToday()): PaymentMix[] {
  return datesOf(from, to).flatMap(date => {
    const total = demoPaymentsTotal(date, today);
    if (total === null) return [];
    let left = total;
    return TENDERS.map((tender, index) => {
      const amount = index === TENDERS.length - 1 ? round2(left) : round2(total * tender.share);
      left -= amount;
      const count = Math.max(1, Math.round(amount / 60));
      return {
        tradingDate: date,
        paymentTypeName: tender.name,
        amount,
        tip: tender.name === "Card" || tender.name === "Amex" ? round2(amount * (0.004 + hash(`tip${date}${tender.name}`) * 0.004)) : 0,
        count,
        hasConflict: false,
      };
    });
  });
}

export function demoPaymentQualification(from: string, to: string, today = venueToday()): PaymentImportQualification {
  const day = demoCashGaps(today).importIssueDay;
  const affected = day >= from && day <= to;
  return {
    unresolvedRows: affected ? 3 : 0,
    affectedDates: affected ? [day] : [],
    hasUndatedRows: false,
    notices: affected ? ["3 Lightspeed payment rows couldn't be matched to a sale."] : [],
    days: affected ? [{ date: day, count: 3 }] : [],
    undatedRows: 0,
  };
}

function variance(date: string, register: number, today: string): number {
  if (date === demoCashGaps(today).shortDay && register === 0) return -48.2;
  const roll = hash(`v${date}${register}`);
  if (roll < 0.55) return 0;
  return round2((hash(`a${date}${register}`) - 0.5) * 6);
}

export function demoCloses(from: string, to: string, today = venueToday()): PlatformFigureComparison[] {
  const gaps = demoCashGaps(today);
  let number = 1800;
  const figures: PlatformFigureComparison[] = [];
  for (const date of datesOf(addDays(today, -400), addDays(today, -1))) {
    const total = demoPaymentsTotal(date, today);
    if (total === null || date === gaps.noCloseDay) continue;
    REGISTERS.forEach((register, index) => {
      number += 1;
      if (date < from || date > to) return;
      const recorded = round2(total * register.share);
      const off = variance(date, index, today);
      const counted = round2(recorded + off);
      const base = {
        source: "LIGHTSPEED_PORTAL", report: "reconciliation", scope: `close:00${number}`, periodKind: "DAY",
        periodStart: date, periodEnd: date, unit: "AUD", taxBasis: "INC_TAX", resolvedMinusOurs: null, capturedAt: `${addDays(date, 1)}T03:00:00Z`,
      };
      figures.push(
        { ...base, metric: "takings-counted", platformValue: counted, ourMetric: "lightspeed-portal.takings-recorded", ourValue: recorded, difference: round2(counted - recorded), status: Math.abs(off) > 0.05 ? "DISAGREES" : "AGREES" },
        { ...base, metric: "takings-recorded", platformValue: recorded, ourMetric: null, ourValue: null, difference: null, status: "PLATFORM_ONLY" },
        { ...base, metric: "takings-variance", platformValue: off, ourMetric: null, ourValue: null, difference: null, status: "PLATFORM_ONLY" },
      );
    });
    if (date >= from && date <= to) {
      figures.push({
        source: "LIGHTSPEED_PORTAL", report: "refunds", metric: "refund-amount", scope: "venue", periodKind: "DAY", periodStart: date, periodEnd: date,
        unit: "AUD", taxBasis: "INC_TAX", platformValue: 0, ourMetric: "refund-lines", ourValue: 0, difference: 0, resolvedMinusOurs: null, status: "AGREES", capturedAt: `${addDays(date, 1)}T03:00:00Z`,
      });
    }
  }
  return figures;
}

export function createDemoCashApi(today = venueToday()): CashApi {
  return {
    async getPaymentMix(from, to) {
      return demoPaymentMix(from, to, today);
    },
    async getPaymentImportQualification(from, to) {
      return demoPaymentQualification(from, to, today);
    },
    async getPlatformFigures(from, to) {
      return demoCloses(from, to, today);
    },
  };
}
