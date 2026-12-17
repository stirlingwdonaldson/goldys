import { isApiError } from "@/lib/api/errors";
import { getApi } from "@/lib/api/server";
import { isSameOrigin, seeOther } from "@/lib/auth/session";
import { SOURCE_RESULT_KEY, type SourceResult } from "@/lib/url-state/data";

function back(form: FormData, result: SourceResult): string {
  const raw = form.get("return");
  const url = new URL(typeof raw === "string" && raw.startsWith("/data/sources") ? raw : "/data/sources", "http://local");
  url.searchParams.set(SOURCE_RESULT_KEY, result);
  return `${url.pathname}?${url.searchParams}`;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  const source = form.get("source");
  if (typeof source !== "string" || !/^[A-Z_]{2,32}$/.test(source)) return seeOther(back(form, "failed"));
  try {
    await (await getApi()).runConnector(source);
    return seeOther(back(form, "started"));
  } catch (error) {
    return seeOther(back(form, isApiError(error) && error.status === 403 ? "denied" : "failed"));
  }
}
