import { describe, expect, it } from "vitest";
import type { SalesTrendResult } from "@/lib/api";
import { completeNetSales } from "./kitchen-costs";

const trend = (points: SalesTrendResult["points"]) => ({ points, notices: [] }) as unknown as SalesTrendResult;

describe("completeNetSales", () => {
  it("adds up net sales only when every day in the range has a figure", () => {
    expect(completeNetSales(trend([{ date: "2026-12-01", total: 100 }, { date: "2026-12-02", total: "50.5" }]), "2026-12-01", "2026-12-02")).toBe(150.5);
    expect(completeNetSales(trend([{ date: "2026-12-01", total: 100 }]), "2026-12-01", "2026-12-02")).toBeNull();
    expect(completeNetSales(trend([{ date: "2026-12-01", total: 100 }, { date: "2026-12-02", total: null }]), "2026-12-01", "2026-12-02")).toBeNull();
    expect(completeNetSales(undefined, "2026-12-01", "2026-12-02")).toBeNull();
  });
});
