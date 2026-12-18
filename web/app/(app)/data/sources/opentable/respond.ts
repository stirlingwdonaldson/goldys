import { isApiError } from "@/lib/api/errors";

const NO_STORE = { "Cache-Control": "no-store" };

export function json(body: unknown): Response {
  return Response.json(body, { headers: NO_STORE });
}

export function failure(error: unknown): Response {
  if (isApiError(error)) {
    const status = error.status && error.status >= 400 ? error.status : 502;
    return Response.json({ code: error.code, message: error.message }, { status, headers: NO_STORE });
  }
  return Response.json({ code: "UNEXPECTED_STATUS", message: "The OpenTable browser couldn't be reached." }, { status: 502, headers: NO_STORE });
}
