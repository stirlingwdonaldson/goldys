import "server-only";
import type { CookieJar } from "./cookies";
import { ApiError } from "./errors";
import { createDemoReportingApi } from "./demo-reporting";
import { createDemoCashApi } from "./demo-cash";
import { createDemoDataApi } from "./demo-data";
import { createDemoGuestsApi } from "./demo-guests";
import { createDemoSalesApi } from "./demo-sales";
import { createDemoStockApi } from "./demo-stock";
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
    ...createDemoSalesApi(),
    ...createDemoStockApi(),
    ...createDemoCashApi(),
    ...createDemoGuestsApi(),
    ...createDemoDataApi(),
    async currentUser() {
      return jar.get(DEMO_SESSION_COOKIE) ? DEMO_USER : null;
    },

    async login(input: LoginInput) {
      await delay(300);
      if (!input.email.trim() || !input.password) {
        throw new ApiError("INVALID_CREDENTIALS", "Invalid email or password.", undefined, undefined,
          { status: 401, kind: "http" });
      }
      jar.set({ name: DEMO_SESSION_COOKIE, value: "1", path: "/", httpOnly: true, sameSite: "lax" });
      return DEMO_USER;
    },

    async logout() {
      jar.delete(DEMO_SESSION_COOKIE);
    },
  };
}
