import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { Api } from "@/lib/api/types";

const api = { currentUser: vi.fn(), changePassword: vi.fn() };
vi.mock("@/lib/api/server", () => ({ getApi: async () => api as unknown as Api }));

const { POST } = await import("./route");

function post(fields: Record<string, string>, origin = "http://pub.test"): Request {
  return new Request("http://pub.test/auth/change-password", {
    method: "POST",
    headers: { origin, host: "pub.test" },
    body: new URLSearchParams(fields),
  });
}

const valid = { currentPassword: "temporary", newPassword: "a-new-password", confirmation: "a-new-password" };

beforeEach(() => {
  vi.resetAllMocks();
  api.currentUser.mockResolvedValue({ displayName: "Owner", department: "MANAGEMENT", seniority: "OWNER", mustChangePassword: true });
});

describe("POST /auth/change-password", () => {
  it("refuses a cross-site post", async () => {
    expect((await POST(post(valid, "http://evil.test"))).status).toBe(403);
    expect(api.changePassword).not.toHaveBeenCalled();
  });

  it("returns the user to where they were going once the password is changed", async () => {
    const response = await POST(post({ ...valid, next: "/stock" }));
    expect(api.changePassword).toHaveBeenCalledWith({ currentPassword: "temporary", newPassword: "a-new-password" });
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/stock");
    expect((await POST(post({ ...valid, next: "https://evil.test" }))).headers.get("Location")).toBe("/");
  });

  it("checks the new password before calling the API", async () => {
    expect((await POST(post({ ...valid, confirmation: "different-one", next: "/stock" }))).headers.get("Location")).toBe("/change-password?error=mismatch&next=%2Fstock");
    expect((await POST(post({ ...valid, newPassword: "short", confirmation: "short" }))).headers.get("Location")).toBe("/change-password?error=short");
    expect(api.changePassword).not.toHaveBeenCalled();
  });

  it("tells a refused change from an unreachable server", async () => {
    api.changePassword.mockRejectedValueOnce(new ApiError("VALIDATION_FAILED", "Bad", undefined, undefined, { status: 400, kind: "http" }));
    expect((await POST(post(valid))).headers.get("Location")).toBe("/change-password?error=rejected");
    api.changePassword.mockRejectedValueOnce(new ApiError("NETWORK_ERROR", "Down"));
    expect((await POST(post(valid))).headers.get("Location")).toBe("/change-password?error=unavailable");
  });

  it("sends a signed-out visitor to sign in", async () => {
    api.currentUser.mockResolvedValue(null);
    expect((await POST(post(valid))).headers.get("Location")).toBe("/login");
  });
});
