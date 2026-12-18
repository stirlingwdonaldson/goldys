import { getApi } from "@/lib/api/server";
import { isSameOrigin } from "@/lib/auth/session";
import { failure, json } from "./respond";

export async function GET(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  try {
    return json(await (await getApi()).getOpenTableSession());
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const body: unknown = await request.json().catch(() => null);
  const mode = (body as { mode?: unknown } | null)?.mode === "FULL" ? "FULL" : "INCREMENTAL";
  try {
    return json(await (await getApi()).startOpenTableSession(mode));
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  try {
    await (await getApi()).endOpenTableSession(new URL(request.url).searchParams.get("signOut") === "true");
    return new Response(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
}
