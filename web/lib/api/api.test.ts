import { afterEach, describe, expect, it, vi } from "vitest";
import { parseSetCookie, type CookieJar, type SetCookie } from "./cookies";
import { DEMO_SESSION_COOKIE } from "./demo";
import { apiMode, createApi, isApiError } from "./index";
import { BACKEND_TIMEOUT_MS } from "./live";

function memoryJar(initial: Record<string, string> = {}): CookieJar & { values: Map<string, SetCookie> } {
  const values = new Map(Object.entries(initial).map(([name, value]) => [name, { name, value }]));
  return {
    values,
    get: name => values.get(name)?.value,
    header: () => [...values.values()].map(c => `${c.name}=${c.value}`).join("; "),
    set: cookie => { values.set(cookie.name, cookie); },
    delete: name => { values.delete(name); },
  };
}

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), { ...init, headers: { "Content-Type": "application/json", ...init.headers } });
}

const profile = { displayName: "Fixture owner", department: "MANAGEMENT", seniority: "OWNER", mustChangePassword: false };

afterEach(() => vi.unstubAllGlobals());

describe("apiMode", () => {
  it("uses the explicit setting", () => {
    expect(apiMode({ GOLDYS_API_MODE: "live", NODE_ENV: "development" })).toBe("live");
    expect(apiMode({ GOLDYS_API_MODE: "demo", NODE_ENV: "production" })).toBe("demo");
  });
  it("defaults to demo in development and live in production", () => {
    expect(apiMode({ NODE_ENV: "development" })).toBe("demo");
    expect(apiMode({ NODE_ENV: "production" })).toBe("live");
  });
  it("fails loudly on an unknown setting", () => {
    expect(() => apiMode({ GOLDYS_API_MODE: "staging" })).toThrow(/GOLDYS_API_MODE/);
  });
});

describe("demo api", () => {
  it("never calls the network and keeps its session in its own cookie", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const jar = memoryJar();
    const api = createApi("demo", jar, "http://java.invalid");
    expect(await api.currentUser()).toBeNull();
    await api.login({ email: "owner@example.com", password: "anything" });
    expect(jar.values.get(DEMO_SESSION_COOKIE)?.httpOnly).toBe(true);
    expect(await api.currentUser()).not.toBeNull();
    await api.logout();
    expect(await api.currentUser()).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("makes a sign-in with the temporary password change it before anything else", async () => {
    const api = createApi("demo", memoryJar(), "http://java.invalid");
    expect((await api.login({ email: "owner@example.com", password: "temporary" })).mustChangePassword).toBe(true);
    expect((await api.currentUser())?.mustChangePassword).toBe(true);
    await expect(api.changePassword({ currentPassword: "temporary", newPassword: "temporary" })).rejects.toThrow();
    await api.changePassword({ currentPassword: "temporary", newPassword: "a-new-password" });
    expect((await api.currentUser())?.mustChangePassword).toBe(false);
  });
});

describe("live api", () => {
  it("gives up on a stalled backend request so it frees its slot", async () => {
    vi.useFakeTimers();
    try {
      const fetchSpy = vi.fn((_url: URL, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
        init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
      }));
      vi.stubGlobal("fetch", fetchSpy);
      const api = createApi("live", memoryJar({ JSESSIONID: "abc" }), "http://java.test");
      const pending = api.currentUser().catch(error => error);
      await vi.advanceTimersByTimeAsync(BACKEND_TIMEOUT_MS);
      const error = await pending;
      expect(isApiError(error) && error.code).toBe("NETWORK_ERROR");
    } finally {
      vi.useRealTimers();
    }
  });

  it("forwards the browser's session cookie to the Java API", async () => {
    const fetchSpy = vi.fn(async () => json(profile));
    vi.stubGlobal("fetch", fetchSpy);
    const api = createApi("live", memoryJar({ JSESSIONID: "abc" }), "http://java.test");
    expect(await api.currentUser()).toEqual(profile);
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe("http://java.test/api/me");
    expect(new Headers(init.headers).get("Cookie")).toBe("JSESSIONID=abc");
  });

  it("reads reporting endpoints with their query and treats no reservation summary as missing", async () => {
    const fetchSpy = vi.fn(async (url: URL) => url.pathname === "/api/reservations/summary"
      ? new Response(null, { status: 204 })
      : json({ from: "2026-12-07", to: "2026-12-13", weeks: [] }));
    vi.stubGlobal("fetch", fetchSpy);
    const api = createApi("live", memoryJar({ JSESSIONID: "abc" }), "http://java.test");
    await api.getWeeklyReport("2026-12-07", 1);
    expect(String(fetchSpy.mock.calls[0][0])).toBe("http://java.test/api/reports/weekly?from=2026-12-07&weeks=1");
    expect(await api.getReservationSummary("2026-12-17")).toBeNull();
  });

  it("reads run history and run evidence, and retries invoice files with the CSRF token", async () => {
    const fetchSpy = vi.fn(async (url: URL) => url.pathname === "/api/connectors/CTB/sftp/run" ? new Response(null, { status: 204 }) : json({}));
    vi.stubGlobal("fetch", fetchSpy);
    const api = createApi("live", memoryJar({ JSESSIONID: "abc", "XSRF-TOKEN": "tok" }), "http://java.test");
    await api.getConnectorRunHistory(28);
    await api.getIngestionRun("a b");
    await expect(api.retryInvoiceFiles()).resolves.toBeUndefined();
    const calls = fetchSpy.mock.calls as unknown as [URL, RequestInit][];
    expect(calls.map(([url]) => String(url))).toEqual([
      "http://java.test/api/connectors/runs/history?days=28",
      "http://java.test/api/connectors/runs/a%20b",
      "http://java.test/api/connectors/CTB/sftp/run",
    ]);
    expect(calls[2][1].method).toBe("POST");
    expect(new Headers(calls[2][1].headers).get("X-XSRF-TOKEN")).toBe("tok");
  });

  it("keeps at most four backend requests in flight across Api instances", async () => {
    const pending: (() => void)[] = [];
    let running = 0;
    let peak = 0;
    vi.stubGlobal("fetch", vi.fn(async () => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise<void>(resolve => pending.push(resolve));
      running -= 1;
      return json({ from: "2026-12-07", to: "2026-12-13", weeks: [] });
    }));
    const apis = [createApi("live", memoryJar(), "http://java.test"), createApi("live", memoryJar(), "http://java.test")];
    const reports = Array.from({ length: 10 }, (_, index) => apis[index % 2].getWeeklyReport("2026-12-07", 1));
    while (pending.length || running) {
      await new Promise(resolve => setTimeout(resolve, 0));
      pending.splice(0).forEach(resolve => resolve());
    }
    await Promise.all(reports);
    expect(peak).toBe(4);
  });

  it("treats a 401 as signed out", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ code: "AUTH_REQUIRED", message: "Sign in to continue." }, { status: 401 })));
    expect(await createApi("live", memoryJar(), "http://java.test").currentUser()).toBeNull();
  });

  it("relays the session cookie Java sets on login", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(profile, {
      headers: { "Set-Cookie": "JSESSIONID=new; Path=/; HttpOnly; SameSite=Lax" },
    })));
    const jar = memoryJar();
    await createApi("live", jar, "http://java.test").login({ email: "a@b.c", password: "pw" });
    expect(jar.values.get("JSESSIONID")).toEqual({ name: "JSESSIONID", value: "new", path: "/", httpOnly: true, sameSite: "lax" });
  });

  it("reports invalid credentials as an ApiError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ code: "INVALID_CREDENTIALS", message: "Bad" }, { status: 401 })));
    const error = await createApi("live", memoryJar(), "http://java.test").login({ email: "a@b.c", password: "x" }).catch(e => e);
    expect(isApiError(error) && error.code).toBe("INVALID_CREDENTIALS");
  });

  it("sends the CSRF token on logout and clears the session even if Java refuses", async () => {
    const fetchSpy = vi.fn(async () => json({ code: "NOT_PERMITTED", message: "No" }, { status: 403 }));
    vi.stubGlobal("fetch", fetchSpy);
    const jar = memoryJar({ JSESSIONID: "abc", "XSRF-TOKEN": "tok" });
    await expect(createApi("live", jar, "http://java.test").logout()).rejects.toThrow();
    const [, init] = fetchSpy.mock.calls[0] as unknown as [URL, RequestInit];
    expect(new Headers(init.headers).get("X-XSRF-TOKEN")).toBe("tok");
    expect(jar.get("JSESSIONID")).toBeUndefined();
  });
});

describe("parseSetCookie", () => {
  it("reads attributes and ignores malformed headers", () => {
    expect(parseSetCookie("XSRF-TOKEN=a=b; Path=/; Max-Age=0; Secure; SameSite=Strict")).toEqual({
      name: "XSRF-TOKEN", value: "a=b", path: "/", maxAge: 0, secure: true, sameSite: "strict",
    });
    expect(parseSetCookie("=nothing")).toBeNull();
  });
});
