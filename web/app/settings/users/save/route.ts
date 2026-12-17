import { isApiError } from "@/lib/api/errors";
import { getApi } from "@/lib/api/server";
import { MIN_PASSWORD_LENGTH } from "@/lib/account/password";
import { isSameOrigin, seeOther } from "@/lib/auth/session";
import type { UsersResult } from "@/lib/url-state/settings";

const back = (result: UsersResult) => seeOther(`/settings/users?users=${result}`);

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  const api = await getApi();
  const id = text(form, "id");
  const name = text(form, "displayName");
  const password = form.get("password");
  const passwordOk = typeof password === "string" && password.length >= MIN_PASSWORD_LENGTH;
  try {
    switch (text(form, "intent")) {
      case "create":
        if (!name || !text(form, "email") || !passwordOk) return back("invalid");
        await api.createUser({ displayName: name, email: text(form, "email"), password: password as string });
        return back("created");
      case "rename":
        if (!id || !name) return back("invalid");
        await api.updateUser(id, { displayName: name });
        return back("renamed");
      case "deactivate":
      case "reactivate": {
        if (!id) return back("invalid");
        const active = text(form, "intent") === "reactivate";
        await api.updateUser(id, { active });
        return back(active ? "reactivated" : "deactivated");
      }
      case "reset":
        if (!id || !passwordOk) return back("invalid");
        await api.resetUserPassword(id, password as string);
        return back("reset");
      default:
        return back("invalid");
    }
  } catch (error) {
    if (isApiError(error) && error.status === 403) return back("denied");
    if (isApiError(error) && error.status === 400) return back("invalid");
    return back("failed");
  }
}
