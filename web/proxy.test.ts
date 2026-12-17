import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it, vi } from "vitest";
import { config } from "./proxy";

describe("proxy matcher", () => {
  it("runs for app pages", () => {
    for (const url of ["/", "/login", "/settings", "/classical"]) {
      expect(unstable_doesMiddlewareMatch({ config, url }), url).toBe(true);
    }
  });
  it("leaves proxied and internal paths alone", () => {
    for (const url of ["/classic", "/classic/login", "/classic/_next/static/x.js", "/api/me", "/auth/login", "/_next/static/x.js"]) {
      expect(unstable_doesMiddlewareMatch({ config, url }), url).toBe(false);
    }
  });
});

describe("rewrites", () => {
  it("send the API to the backend and /classic to the classic frontend", async () => {
    vi.stubEnv("BACKEND_ORIGIN", "http://backend:8080");
    vi.stubEnv("CLASSIC_ORIGIN", "http://frontend:3000");
    vi.resetModules();
    const { default: nextConfig } = await import("./next.config");
    expect(await nextConfig.rewrites!()).toEqual([
      { source: "/api/:path*", destination: "http://backend:8080/api/:path*" },
      { source: "/classic", destination: "http://frontend:3000/classic" },
      { source: "/classic/:path*", destination: "http://frontend:3000/classic/:path*" },
    ]);
    vi.unstubAllEnvs();
  });
});
