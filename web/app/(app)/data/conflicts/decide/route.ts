import { isApiError } from "@/lib/api/errors";
import { getApi } from "@/lib/api/server";
import { isSameOrigin, seeOther } from "@/lib/auth/session";
import { DECISION_RESULT_KEY, type DecisionResult } from "@/lib/url-state/data";
import { isIsoDate } from "@/lib/url-state/period";

const RETURN_PATHS = ["/data/conflicts", "/data/review"];

function back(form: FormData, result: DecisionResult): string {
  const raw = form.get("return");
  const safe = typeof raw === "string" && RETURN_PATHS.some(path => raw === path || raw.startsWith(`${path}?`)) ? raw : "/data/conflicts";
  const url = new URL(safe, "http://local");
  url.searchParams.set(DECISION_RESULT_KEY, result);
  if (result === "saved" || result === "global") url.searchParams.delete("record");
  return `${url.pathname}?${url.searchParams}`;
}

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  const kind = text(form, "kind");
  const date = text(form, "date");
  const source = text(form, "source");
  const product = text(form, "product");
  const reason = text(form, "reason").slice(0, 500) || undefined;
  const global = text(form, "global") === "on";
  if (!isIsoDate(date) || !/^[A-Z_]{2,32}$/.test(source) || (kind === "product" ? !product : kind !== "daily")) {
    return seeOther(back(form, "invalid"));
  }
  try {
    const api = await getApi();
    if (kind === "daily") await api.saveOverride({ recordId: date, field: text(form, "field") || "daily_sales", source, reason, global });
    else await api.saveProductOverride({ date, product, source, reason, global });
    return seeOther(back(form, global ? "global" : "saved"));
  } catch (error) {
    return seeOther(back(form, isApiError(error) && error.status === 403 ? "denied" : "failed"));
  }
}
