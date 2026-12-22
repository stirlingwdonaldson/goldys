import { beforeEach, describe, expect, it, vi } from "vitest";

describe("demo global rules", () => {
  beforeEach(() => {
    vi.resetModules();
    delete (globalThis as { goldysDemoDecisions?: unknown }).goldysDemoDecisions;
  });

  it("clears every daily conflict and leaves items sold alone", async () => {
    const api = (await import("./demo-data")).createDemoDataApi("2026-12-22");
    const before = await api.listReconciliationExceptions(0, 50);
    expect(before.total).toBeGreaterThan(1);
    const [first] = before.items;

    await api.saveOverride({ recordId: first.recordId, field: "daily_sales", source: "CTB" });
    expect((await api.listReconciliationExceptions(0, 50)).total).toBe(before.total - 1);

    await api.saveOverride({ recordId: first.recordId, field: "daily_sales", source: "CTB", global: true });
    expect((await api.listReconciliationExceptions(0, 50)).total).toBe(0);
    expect((await api.listProductExceptions(0, 50)).total).toBeGreaterThan(0);
    expect((await api.listResolutionRules()).find(rule => rule.entityType === "daily_sales"))
      .toMatchObject({ strategy: "priority", sourcePriority: ["CTB", "LIGHTSPEED"], flagDifferences: false });
  });
});
