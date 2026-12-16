import { describe, expect, it } from "vitest";
import { isActive, navItemFor } from "./nav";

describe("isActive", () => {
  it("matches Home only on the root", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/sales", "/")).toBe(false);
  });
  it("matches a section and its children but not a sibling prefix", () => {
    expect(isActive("/plan/targets", "/plan")).toBe(true);
    expect(isActive("/planning", "/plan")).toBe(false);
  });
});

describe("navItemFor", () => {
  it("names the most specific destination", () => {
    expect(navItemFor("/data/conflicts")?.label).toBe("Conflicts and rules");
    expect(navItemFor("/plan/forecast")?.label).toBe("Plan");
    expect(navItemFor("/components")?.label).toBe("Components");
    expect(navItemFor("/nowhere")).toBeUndefined();
  });
});
