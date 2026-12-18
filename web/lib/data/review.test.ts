import { describe, expect, it } from "vitest";
import type { RecipeCosting, ReconciliationException } from "@/lib/api/types";
import { buildReviewQueue, PRODUCTS_LISTED, type ReviewInput } from "./review";

const empty: ReviewInput = { sourceIssues: [], daily: [], dailyTotal: 0, products: [], productsTotal: 0, flags: [], recipes: [], recompute: null };

const product = (name: string): ReconciliationException => ({ id: `2026-12-10:${name}`, recordId: name, entity: name, field: name,
  sources: [{ source: "LIGHTSPEED", value: "2 × $10.00" }, { source: "CTB", value: "1 × $5.00" }], status: "conflict" });

describe("buildReviewQueue", () => {
  it("puts what changes a headline before checks, and opens conflicts in place", () => {
    const items = buildReviewQueue({
      ...empty,
      recipes: [{ recipeId: 1, name: "Parma", folder: null, portionSize: null, costPerPortion: null, actualCost: null, costGap: null, menuPrice: null, margin: null, stale: true } as RecipeCosting],
      daily: [{ id: "2026-12-04:daily_sales", recordId: "2026-12-04", entity: "2026-12-04", field: "daily_sales",
        sources: [{ source: "LIGHTSPEED", value: null }, { source: "CTB", value: "100.00" }], status: "missing" }],
      dailyTotal: 1,
    });
    expect(items.map(item => item.id)).toEqual(["d:2026-12-04", "recipes"]);
    expect(items[0]).toMatchObject({ title: "Lightspeed didn't send sales for Fri 4 Dec", target: { record: "d:2026-12-04" } });
  });

  it("summarises items sold once there are more than it lists", () => {
    const names = Array.from({ length: PRODUCTS_LISTED + 1 }, (_, index) => `item ${index}`);
    const items = buildReviewQueue({ ...empty, products: names.slice(0, PRODUCTS_LISTED).map(product), productsTotal: names.length });
    expect(items).toEqual([expect.objectContaining({ id: "products", title: "Sources disagree on 4 items sold" })]);
  });

  it("ranks a source needing sign-in as bad and a late one as caution, opening the source", () => {
    const items = buildReviewQueue({ ...empty, sourceIssues: [
      { source: "OPENTABLE", state: "late", title: "OpenTable is late", detail: "" },
      { source: "TANDA", state: "signIn", title: "Tanda needs you to sign in again", detail: "Renew it." },
    ] });
    expect(items.map(item => [item.id, item.tone])).toEqual([["source:TANDA:signIn", "bad"], ["source:OPENTABLE:late", "caution"]]);
    expect(items[0].target).toEqual({ record: "source:TANDA" });
  });

  it("is empty when nothing is wrong", () => {
    expect(buildReviewQueue(empty)).toEqual([]);
  });
});
