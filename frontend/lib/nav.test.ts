import { describe, it, expect } from "vitest";
import { findNav, NAV_GROUPS } from "./nav";

describe("findNav", () => {
  it("names pages the same way as the sidebar, with their section", () => {
    expect(findNav("/dashboard")).toMatchObject({ group: null, item: { title: "Home" } });
    expect(findNav("/my-work")).toMatchObject({ group: null, item: { title: "My work" } });
    expect(findNav("/reconciliation")).toMatchObject({ group: "Data quality", item: { title: "Reconciliation" } });
    expect(findNav("/data-health")).toMatchObject({ group: "Data quality", item: { title: "Data health" } });
    expect(findNav("/flow-lab")).toMatchObject({ group: "Tools", item: { title: "Flow lab" } });
  });
  it("lists Transactions directly after Sales in Reports", () => {
    const titles = NAV_GROUPS.find((g) => g.label === "Reports")?.items.map((i) => i.title) ?? [];
    expect(titles.indexOf("Transactions")).toBe(titles.indexOf("Sales") + 1);
    expect(findNav("/sales-detail")).toMatchObject({ group: "Reports", item: { href: "/sales-detail" } });
  });
  it("puts chat history under Ask Goldy's", () => {
    expect(findNav("/conversations")).toMatchObject({ group: "Ask Goldy’s", item: { title: "Chat history" } });
  });
  it("keeps every page in exactly one group", () => {
    const hrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it("does not prefix-match a different page", () => {
    expect(findNav("/dashboards")?.item.title).toBe("Custom dashboards");
  });
  it("returns null for unknown paths", () => {
    expect(findNav("/nope")).toBeNull();
  });
});
