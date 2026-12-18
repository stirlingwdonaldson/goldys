import "server-only";
import type { CookieJar } from "./cookies";
import { ApiError } from "./errors";
import { createDemoForecastApi, createDemoReportingApi } from "./demo-reporting";
import { createDemoCashApi } from "./demo-cash";
import { createDemoDataApi } from "./demo-data";
import { createDemoGuestsApi } from "./demo-guests";
import { createDemoAskApi } from "./demo-ask";
import { createDemoSalesApi } from "./demo-sales";
import { createDemoStockApi } from "./demo-stock";
import { createDemoAccountApi, DEMO_MUST_CHANGE, DEMO_TEMPORARY_PASSWORD } from "./demo-account";
import type { Api, CurrentUser, LoginInput } from "./types";

export const DEMO_SESSION_COOKIE = "goldys-demo-session";

export const DEMO_USER: CurrentUser = {
  displayName: "Demo Owner",
  department: "MANAGEMENT",
  seniority: "OWNER",
  mustChangePassword: false,
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function createDemoApi(jar: CookieJar): Api {
  return {
    ...createDemoReportingApi(),
    ...createDemoForecastApi(),
    ...createDemoSalesApi(),
    ...createDemoStockApi(),
    ...createDemoCashApi(),
    ...createDemoGuestsApi(),
    ...createDemoDataApi(),
    async currentUser() {
      const session = jar.get(DEMO_SESSION_COOKIE);
      if (!session) return null;
      return session === DEMO_MUST_CHANGE ? { ...DEMO_USER, mustChangePassword: true } : DEMO_USER;
    },

    async login(input: LoginInput) {
      await delay(300);
      if (!input.email.trim() || !input.password) {
        throw new ApiError("INVALID_CREDENTIALS", "Invalid email or password.", undefined, undefined,
          { status: 401, kind: "http" });
      }
      const mustChange = input.password === DEMO_TEMPORARY_PASSWORD;
      jar.set({ name: DEMO_SESSION_COOKIE, value: mustChange ? DEMO_MUST_CHANGE : "1", path: "/", httpOnly: true, sameSite: "lax" });
      return mustChange ? { ...DEMO_USER, mustChangePassword: true } : DEMO_USER;
    },

    async logout() {
      jar.delete(DEMO_SESSION_COOKIE);
    },

    ...createDemoAccountApi(jar, DEMO_SESSION_COOKIE),
    ...createDemoAskApi(),
  };
}
