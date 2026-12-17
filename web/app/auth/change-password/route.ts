import { getApi } from "@/lib/api/server";
import { changeFailure, changePasswordHref, newPasswordProblem } from "@/lib/account/password";
import { nextPath } from "@/lib/auth/redirect";
import { isSameOrigin, seeOther } from "@/lib/auth/session";

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  const next = field(form, "next");
  const api = await getApi();
  if (!(await api.currentUser())) return seeOther("/login");
  const newPassword = field(form, "newPassword");
  const problem = newPasswordProblem(newPassword, field(form, "confirmation"));
  if (problem) return seeOther(changePasswordHref(next, problem));
  try {
    await api.changePassword({ currentPassword: field(form, "currentPassword"), newPassword });
  } catch (error) {
    return seeOther(changePasswordHref(next, changeFailure(error)));
  }
  return seeOther(nextPath(next));
}
