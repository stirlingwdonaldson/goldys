import type { CookieJar } from "./cookies";
import { createDemoApi } from "./demo";
import { createLiveApi } from "./live";
import type { ApiMode } from "./mode";
import type { Api } from "./types";

export function createApi(mode: ApiMode, jar: CookieJar, origin: string): Api {
  return mode === "demo" ? createDemoApi(jar) : createLiveApi(jar, origin);
}

export { apiMode, type ApiMode } from "./mode";
export { ApiError, isApiError } from "./errors";
export type { Api, CurrentUser, LoginInput } from "./types";
