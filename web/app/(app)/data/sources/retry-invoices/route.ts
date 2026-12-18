import { isApiError } from "@/lib/api/errors";
import { getApi } from "@/lib/api/server";
import { isSameOrigin, seeOther } from "@/lib/auth/session";
import { RETRY_RESULT_KEY, type RetryResult } from "@/lib/url-state/data";

function back(form: FormData, result: RetryResult): string {
  const raw = form.get("return");
  const safe = typeof raw === "string" && (raw === "/data/sources" || raw.startsWith("/data/sources?")) ? raw : "/data/sources";
  const url = new URL(safe, "http://local");
  url.searchParams.set(RETRY_RESULT_KEY, result);
  return `${url.pathname}?${url.searchParams}`;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  try {
    await (await getApi()).retryInvoiceFiles();
    return seeOther(back(form, "checked"));
  } catch (error) {
    return seeOther(back(form, isApiError(error) && error.status === 403 ? "denied" : "failed"));
  }
}
