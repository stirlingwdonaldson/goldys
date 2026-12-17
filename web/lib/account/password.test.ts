import { describe, expect, it } from "vitest";
import { changePasswordHref, newPasswordProblem } from "./password";

describe("changePasswordHref", () => {
  it("keeps where the user was going, but never an outside or looping target", () => {
    expect(changePasswordHref("/sales?period=2026-w50")).toBe("/change-password?next=%2Fsales%3Fperiod%3D2026-w50");
    expect(changePasswordHref("/")).toBe("/change-password");
    expect(changePasswordHref("//evil.test")).toBe("/change-password");
    expect(changePasswordHref("/change-password?next=/x")).toBe("/change-password");
    expect(changePasswordHref("/stock", "mismatch")).toBe("/change-password?error=mismatch&next=%2Fstock");
  });
});

describe("newPasswordProblem", () => {
  it("needs eight characters typed the same twice", () => {
    expect(newPasswordProblem("short", "short")).toBe("short");
    expect(newPasswordProblem("long-enough", "long-enougH")).toBe("mismatch");
    expect(newPasswordProblem("long-enough", "long-enough")).toBeNull();
  });
});
