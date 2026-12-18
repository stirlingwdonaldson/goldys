import { isApiError } from "@/lib/api/errors";
import { getApi } from "@/lib/api/server";
import { isSameOrigin, seeOther } from "@/lib/auth/session";
import { newForecastInput } from "@/lib/plan/forecast";
import { FORECAST_RESULT_KEY, type ForecastResult } from "@/lib/url-state/parsers";
import { venueToday } from "@/lib/url-state/period";

function back(form: FormData, result: ForecastResult): string {
  const raw = form.get("return");
  const url = new URL(typeof raw === "string" && raw.startsWith("/plan/forecast") ? raw : "/plan/forecast", "http://local");
  url.searchParams.set(FORECAST_RESULT_KEY, result);
  return `${url.pathname}?${url.searchParams}`;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  try {
    await (await getApi()).createForecastRun(newForecastInput(venueToday()));
    return seeOther(back(form, "started"));
  } catch (error) {
    return seeOther(back(form, isApiError(error) && error.status === 403 ? "denied" : "failed"));
  }
}
