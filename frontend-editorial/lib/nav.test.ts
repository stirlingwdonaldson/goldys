import { describe, expect, it } from "vitest";
import { findNav, NAV_GROUPS, pagesOf } from "./nav";

describe("findNav", () => {
  it("names top-level pages by job", () => {
    expect(findNav("/dashboard")).toMatchObject({ group: "Read", desk: null, item: { title: "Today" } });
    expect(findNav("/my-work")).toMatchObject({ group: "Act", item: { title: "Needs you" } });
    expect(findNav("/data-health")).toMatchObject({ group: "Back office", item: { title: "Data health" } });
  });

  it("finds pages inside a desk", () => {
    expect(findNav("/stock-cover")).toMatchObject({ group: "Desks", desk: { title: "Kitchen" }, item: { title: "Stock cover" } });
    expect(findNav("/reviews")).toMatchObject({ desk: { title: "Floor" }, item: { title: "Reviews" } });
    expect(findNav("/recipes/12")?.item.title).toBe("Recipes");
  });

  it("returns null for unknown paths", () => {
    expect(findNav("/nope")).toBeNull();
  });

  it("keeps every existing route reachable from the sidebar", () => {
    const hrefs = new Set(NAV_GROUPS.flatMap(pagesOf).map((p) => p.href));
    for (const route of ["/dashboard", "/my-work", "/reconciliation", "/ask-goldys", "/conversations", "/reservations", "/kitchen", "/wastage", "/stocktakes", "/stock-cover", "/invoices", "/products", "/staff", "/weekly-report", "/sales", "/sales-detail", "/dashboards", "/reviews", "/forecasting", "/flow-lab", "/entity-map", "/resolution-rules", "/data-health", "/data", "/logs", "/recipes", "/components"]) {
      expect(hrefs.has(route), route).toBe(true);
    }
  });
});
