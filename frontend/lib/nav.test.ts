import { describe, it, expect } from "vitest";
import { findNav, groupPages, NAV_GROUPS } from "./nav";

describe("findNav", () => {
  it("names pages the same way as the sidebar, with their group or folder", () => {
    expect(findNav("/dashboard")).toMatchObject({ group: "Read", item: { title: "Today" } });
    expect(findNav("/my-work")).toMatchObject({ group: "Act", item: { title: "Needs you" } });
    expect(findNav("/stock-cover")).toMatchObject({ group: "Kitchen", item: { title: "Stock cover" } });
    expect(findNav("/sales")).toMatchObject({ group: "Sales", item: { title: "Overview" } });
    expect(findNav("/data-health")).toMatchObject({ group: "Back office", item: { title: "Data health" } });
  });
  it("lists Sales detail directly after the sales overview", () => {
    const sales = NAV_GROUPS.flatMap((g) => g.items).find((e) => e.title === "Sales");
    expect(sales?.children?.map((c) => c.href)).toEqual(["/sales", "/sales-detail"]);
  });
  it("keeps every page in exactly one place", () => {
    const hrefs = NAV_GROUPS.flatMap((g) => groupPages(g).map((p) => p.item.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it("does not prefix-match a different page", () => {
    expect(findNav("/dashboards")?.item.title).toBe("Custom dashboards");
  });
  it("returns null for unknown paths", () => {
    expect(findNav("/nope")).toBeNull();
  });
});
