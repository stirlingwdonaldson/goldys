import { describe, expect, it } from "vitest";
import { loginHref, nextPath } from "./redirect";

describe("loginHref", () => {
  it("remembers the requested page with its query", () => {
    expect(loginHref("/sales?period=week%3A2026-12-07")).toBe("/login?next=%2Fsales%3Fperiod%3Dweek%253A2026-12-07");
  });
  it("adds nothing for the root or the login page itself", () => {
    expect(loginHref("/")).toBe("/login");
    expect(loginHref("/login")).toBe("/login");
    expect(loginHref(null)).toBe("/login");
  });
});

describe("nextPath", () => {
  it("returns a same-origin app path", () => {
    expect(nextPath("/sales")).toBe("/sales");
  });
  it.each([null, "", "https://evil.example", "//evil.example", "/\\evil.example"])(
    "falls back to Home for %j",
    (next) => {
      expect(nextPath(next)).toBe("/");
    },
  );
});
