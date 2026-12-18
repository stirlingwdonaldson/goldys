import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { CookieJar } from "./cookies";
import { apiMode, createApi, type Api, type ApiMode } from "./index";
import { memoizeReads } from "./memo";

export function currentApiMode(): ApiMode {
  return apiMode({ GOLDYS_API_MODE: process.env.GOLDYS_API_MODE, NODE_ENV: process.env.NODE_ENV });
}

export const getApi = cache(async (): Promise<Api> => {
  const store = await cookies();
  const jar: CookieJar = {
    get: name => store.get(name)?.value,
    header: () => store.toString(),
    set: cookie => { store.set(cookie); },
    delete: name => { store.delete(name); },
  };
  return memoizeReads(createApi(currentApiMode(), jar, process.env.BACKEND_ORIGIN ?? "http://localhost:8080"));
});
