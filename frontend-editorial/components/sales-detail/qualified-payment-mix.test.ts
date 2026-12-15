import { expect, it, vi } from "vitest";
import { loadQualifiedPaymentMix, paymentDayCoverage } from "./qualified-payment-mix";

const from = "2026-10-01";
const to = "2026-10-07";
const clear = { unresolvedRows: 0, affectedDates: [], hasUndatedRows: false, notices: [], days: [], undatedRows: 0 };
const incomplete = { unresolvedRows: 1, affectedDates: [from], hasUndatedRows: false, notices: ["Incomplete payment subtotal"], days: [{ date: from, count: 1 }], undatedRows: 0 };
const rows = [{ tradingDate: from, paymentTypeName: "Cash", amount: 10, tip: 0, count: 1, hasConflict: false }];

it("retains the warning with old observations when recovery clears it during the mix request", async () => {
  let recovered = false;
  const api = {
    getPaymentImportQualification: vi.fn(async () => recovered ? clear : incomplete),
    getPaymentMix: vi.fn(async () => { recovered = true; return rows; }),
  };
  const signal = new AbortController().signal;
  expect(await loadQualifiedPaymentMix(api, from, to, signal)).toEqual({ mix: rows, qualification: incomplete });
  expect(api.getPaymentMix).toHaveBeenCalledWith(from, to, { signal });
  expect(api.getPaymentImportQualification).toHaveBeenCalledTimes(2);
  expect(await loadQualifiedPaymentMix(api, from, to, signal)).toEqual({ mix: rows, qualification: clear });
});

it("includes an issue recorded while the mix request is running", async () => {
  const api = {
    getPaymentImportQualification: vi.fn().mockResolvedValueOnce(clear).mockResolvedValueOnce(incomplete),
    getPaymentMix: vi.fn(async () => rows),
  };
  expect((await loadQualifiedPaymentMix(api, from, to)).qualification).toEqual(incomplete);
});

it("fails the paired result if the after-read qualification cannot be fetched", async () => {
  const api = {
    getPaymentImportQualification: vi.fn().mockResolvedValueOnce(clear).mockRejectedValueOnce(new Error("Unavailable")),
    getPaymentMix: vi.fn(async () => rows),
  };
  await expect(loadQualifiedPaymentMix(api, from, to)).rejects.toThrow("Unavailable");
});

it("marks held days red when no payment was accepted and orange when some were", () => {
  const coverage = paymentDayCoverage(
    { days: [{ date: "2026-10-01", count: 2 }, { date: "2026-10-03", count: 1 }], undatedRows: 4 },
    [{ tradingDate: "2026-10-01" }],
    from,
    to,
  );
  expect(coverage.days).toEqual([
    { date: "2026-10-01", count: 2, status: "partial" },
    { date: "2026-10-03", count: 1, status: "missing" },
  ]);
  expect(coverage.undated).toBe(4);
});
