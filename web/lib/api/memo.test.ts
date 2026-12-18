import { describe, expect, it, vi } from "vitest";
import { memoizeReads } from "./memo";
import type { Api } from "./types";

function fakeApi() {
  return {
    getWeeklyReport: vi.fn(async (from: string, weeks: number) => ({ from, weeks })),
    getPaymentImportQualification: vi.fn(async () => ({ qualified: true })),
    saveWeeklyTargets: vi.fn(async () => []),
  };
}

describe("memoizeReads", () => {
  it("sends one request for identical reads and separate ones for different arguments", async () => {
    const raw = fakeApi();
    const api = memoizeReads(raw as unknown as Api);
    const [a, b, c] = await Promise.all([
      api.getWeeklyReport("2026-12-14", 1),
      api.getWeeklyReport("2026-12-14", 1),
      api.getWeeklyReport("2026-12-07", 2),
    ]);
    expect(a).toBe(b);
    expect(c).toEqual({ from: "2026-12-07", weeks: 2 });
    expect(raw.getWeeklyReport).toHaveBeenCalledTimes(2);
  });

  it("never caches reads that must observe change, and forgets every read after a write", async () => {
    const raw = fakeApi();
    const api = memoizeReads(raw as unknown as Api);
    await api.getPaymentImportQualification("2026-12-14", "2026-12-17");
    await api.getPaymentImportQualification("2026-12-14", "2026-12-17");
    expect(raw.getPaymentImportQualification).toHaveBeenCalledTimes(2);
    await api.getWeeklyReport("2026-12-14", 1);
    await api.saveWeeklyTargets({} as never);
    await api.getWeeklyReport("2026-12-14", 1);
    expect(raw.getWeeklyReport).toHaveBeenCalledTimes(2);
  });
});
