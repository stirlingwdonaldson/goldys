import { describe, expect, it, vi } from "vitest";
import { createDemoCashApi, demoCashGaps } from "@/lib/api/demo-cash";
import { demoDeletedSaleTotals, demoSaleItemMix } from "@/lib/api/demo-sales";
import type { PaymentMix, PlatformFigureComparison, SaleItemMix } from "@/lib/api/types";
import { addDays, weekOf } from "@/lib/url-state/period";
import { closesOf, importIssueDays, loadCash, loadQualifiedPaymentMix, settlement, tenders } from "./cash";

const from = "2026-10-01";
const to = "2026-10-07";
const TODAY = "2026-12-16";
const clear = { unresolvedRows: 0, affectedDates: [], hasUndatedRows: false, notices: [], days: [], undatedRows: 0 };
const incomplete = { unresolvedRows: 1, affectedDates: [from], hasUndatedRows: false, notices: ["Incomplete payment subtotal"], days: [{ date: from, count: 1 }], undatedRows: 0 };
const rows: PaymentMix[] = [{ tradingDate: from, paymentTypeName: "Cash", amount: 10, tip: 0, count: 1, hasConflict: false }];

describe("qualified payment mix", () => {
  it("keeps the warning when recovery clears it during the mix request", async () => {
    let recovered = false;
    const api = {
      getPaymentImportQualification: vi.fn(async () => recovered ? clear : incomplete),
      getPaymentMix: vi.fn(async () => { recovered = true; return rows; }),
    };
    expect(await loadQualifiedPaymentMix(api, from, to)).toEqual({ mix: rows, qualification: incomplete });
    expect(await loadQualifiedPaymentMix(api, from, to)).toEqual({ mix: rows, qualification: clear });
  });

  it("includes an issue recorded while the mix request is running", async () => {
    const api = {
      getPaymentImportQualification: vi.fn().mockResolvedValueOnce(clear).mockResolvedValueOnce(incomplete),
      getPaymentMix: vi.fn(async () => rows),
    };
    expect((await loadQualifiedPaymentMix(api, from, to)).qualification).toEqual(incomplete);
  });

  it("marks a held day partial when some payments were accepted and missing when none were", () => {
    expect(importIssueDays({ days: [{ date: "2026-10-01", count: 2 }, { date: "2026-10-03", count: 1 }] }, [{ tradingDate: "2026-10-01" }])).toEqual([
      { date: "2026-10-01", count: 2, status: "partial" },
      { date: "2026-10-03", count: 1, status: "missing" },
    ]);
  });
});

describe("settlement", () => {
  const items: SaleItemMix[] = [
    { tradingDate: from, categoryName: "Drinks", quantity: 1, amount: 11050, hasConflict: false },
    { tradingDate: from, categoryName: "Food", quantity: 1, amount: 6630, hasConflict: false },
    { tradingDate: from, categoryName: "Other", quantity: 1, amount: 740, hasConflict: false },
  ];
  const paid = (amounts: number[]): PaymentMix[] => amounts.map((value, index) => ({ tradingDate: from, paymentTypeName: `T${index}`, amount: value, tip: 0, count: 1, hasConflict: false }));

  it("compares payments with sales rung in cents and counts deleted orders", () => {
    const result = settlement(items, paid([11900, 2310, 3580, 588]), [{ tradingDate: from, count: 14, totalIncTax: 612, totalTax: 55.64, hasConflict: false }]);
    expect(result).toMatchObject({ sales: 18420, payments: 18378, difference: -42, deleted: { count: 14, value: 612 }, hasConflict: false, coverageGap: [] });
  });

  it("is missing, not zero, when any amount is unreadable", () => {
    expect(settlement(items, [...paid([100]), { ...paid([1])[0], amount: "n/a" }], []).difference).toBeNull();
  });

  it("names days with sales but no payments", () => {
    const later = { ...items[0], tradingDate: "2026-10-02" };
    expect(settlement([...items, later], paid([18420]), []).coverageGap).toEqual(["2026-10-02"]);
  });

  it("groups tenders and their tips, largest first", () => {
    const mix: PaymentMix[] = [
      { tradingDate: from, paymentTypeName: "Cash", amount: 10, tip: 0, count: 1, hasConflict: false },
      { tradingDate: from, paymentTypeName: "Card", amount: 50, tip: 2, count: 2, hasConflict: false },
      { tradingDate: to, paymentTypeName: "Card", amount: 25.5, tip: 1, count: 1, hasConflict: false },
    ];
    expect(tenders(mix)).toEqual([{ name: "Card", amount: 75.5, tip: 3, count: 3 }, { name: "Cash", amount: 10, tip: 0, count: 1 }]);
  });
});

describe("register closes", () => {
  const figure = (metric: string, value: number, scope = "close:001985"): PlatformFigureComparison => ({
    source: "LIGHTSPEED_PORTAL", report: "reconciliation", metric, scope, periodKind: "DAY", periodStart: "2026-12-15", periodEnd: "2026-12-15",
    unit: "AUD", taxBasis: "INC_TAX", platformValue: value, ourMetric: null, ourValue: null, difference: null, resolvedMinusOurs: null, status: "PLATFORM_ONLY", capturedAt: "",
  });

  it("joins counted, recorded and variance per close and ignores other reports", () => {
    const closes = closesOf([
      figure("takings-counted", 16042.43), figure("takings-recorded", 16042.73), figure("takings-variance", -0.3),
      figure("takings-counted", 100, "close:001986"), figure("takings-recorded", 104.5, "close:001986"),
      { ...figure("refund-amount", 5), report: "refunds", scope: "venue" },
    ]);
    expect(closes).toEqual([
      { number: "001986", date: "2026-12-15", counted: 100, recorded: 104.5, variance: -4.5 },
      { number: "001985", date: "2026-12-15", counted: 16042.43, recorded: 16042.73, variance: -0.3 },
    ]);
  });
});

describe("loadCash", () => {
  it("names a day with payments but no close, the short close and the import issue", async () => {
    const gaps = demoCashGaps(TODAY);
    const api = {
      ...createDemoCashApi(TODAY),
      getSaleItemMix: async (a: string, b: string) => demoSaleItemMix(a, b, TODAY),
      getDeletedSaleTotals: async (a: string, b: string) => demoDeletedSaleTotals(a, b, TODAY),
    };
    const start = addDays(weekOf(TODAY).start, -14);
    const model = await loadCash(api as never, { period: { grain: "range", start, end: addDays(start, 13) }, scope: "both", today: TODAY, tab: "days", page: 1, paymentType: null });
    expect(model.noClose).toEqual([gaps.noCloseDay]);
    expect(model.importIssues).toEqual([{ date: gaps.importIssueDay, count: 3, status: "partial" }]);
    expect(model.varianceCloses.some(close => close.date === gaps.shortDay && close.variance === -48.2)).toBe(true);
    const [variance, , , versus] = model.headlines;
    expect(variance.figure).toMatchObject({ kind: "value", note: { kind: "partial" } });
    expect(versus.figure).toMatchObject({ kind: "value", value: 36.5 });
  });
});
