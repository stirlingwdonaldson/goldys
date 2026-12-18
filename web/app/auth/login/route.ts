import { isApiError } from "@/lib/api";
import { getApi } from "@/lib/api/server";
import { nextPath } from "@/lib/auth/redirect";
import { isSameOrigin, seeOther } from "@/lib/auth/session";

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  const next = nextPath(field(form, "next"));
  try {
    await (await getApi()).login({ email: field(form, "email"), password: field(form, "password") });
    return seeOther(next);
  } catch (error) {
    const reason = isApiError(error) && error.code === "INVALID_CREDENTIALS" ? "invalid" : "unavailable";
    const params = new URLSearchParams({ error: reason });
    if (next !== "/") params.set("next", next);
    return seeOther(`/login?${params}`);
  }
}
