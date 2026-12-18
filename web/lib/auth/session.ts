import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getApi } from "@/lib/api/server";
import type { CurrentUser } from "@/lib/api";
import { loginHref, REQUEST_PATH_HEADER } from "./redirect";

export async function requireUser(): Promise<CurrentUser> {
  const user = await (await getApi()).currentUser();
  if (user) return user;
  redirect(loginHref((await headers()).get(REQUEST_PATH_HEADER)));
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function seeOther(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location } });
}
