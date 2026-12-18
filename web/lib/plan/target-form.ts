import { isApiError } from "@/lib/api";
import { parseEntered } from "@/lib/format";
import { TARGETS_RESULT_KEY, type TargetsResult } from "@/lib/url-state/parsers";
import { isIsoDate, weekOf } from "@/lib/url-state/period";

export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function formNumber(form: FormData, name: string): number | null {
  return parseEntered(formText(form, name));
}

export function formMonday(form: FormData, name: string): string | null {
  const text = formText(form, name);
  return isIsoDate(text) && weekOf(text).start === text ? text : null;
}

export function returnTo(form: FormData, result: TargetsResult): string {
  const raw = formText(form, "return");
  const url = new URL(raw.startsWith("/plan/targets") ? raw : "/plan/targets", "http://local");
  url.searchParams.set(TARGETS_RESULT_KEY, result);
  return `${url.pathname}?${url.searchParams}`;
}

export function failure(error: unknown): TargetsResult {
  if (isApiError(error) && error.status === 403) return "denied";
  if (isApiError(error) && error.status === 400) return "invalid";
  return "failed";
}
