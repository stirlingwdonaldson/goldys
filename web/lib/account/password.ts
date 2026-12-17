import { isApiError } from "@/lib/api/errors";
import { nextPath } from "@/lib/auth/redirect";
import type { PasswordProblem } from "@/lib/url-state/settings";

export const MIN_PASSWORD_LENGTH = 8;

export const CHANGE_PASSWORD_PATH = "/change-password";

export function newPasswordProblem(newPassword: string, confirmation: string): PasswordProblem | null {
  if (newPassword.length < MIN_PASSWORD_LENGTH) return "short";
  if (newPassword !== confirmation) return "mismatch";
  return null;
}

export function changeFailure(error: unknown): PasswordProblem {
  return isApiError(error) && error.status === 400 ? "rejected" : "unavailable";
}

export function changePasswordHref(next: string | null | undefined, error?: PasswordProblem): string {
  const params = new URLSearchParams();
  if (error) params.set("error", error);
  const target = nextPath(next);
  if (target !== "/" && !target.startsWith(CHANGE_PASSWORD_PATH)) params.set("next", target);
  const query = params.toString();
  return query ? `${CHANGE_PASSWORD_PATH}?${query}` : CHANGE_PASSWORD_PATH;
}
