import { expect, it, vi } from "vitest";
import { loadQualifiedPaymentMix } from "./qualified-payment-mix";

const from = "2026-10-01";
const to = "2026-10-07";
const clear = { unresolvedRows: 0, affectedDates: [], hasUndatedRows: false, notices: [] };
const incomplete = { unresolvedRows: 1, affectedDates: [from], hasUndatedRows: false, notices: ["Incomplete payment subtotal"] };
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
