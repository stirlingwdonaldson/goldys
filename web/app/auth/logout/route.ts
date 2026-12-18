import { getApi } from "@/lib/api/server";
import { isSameOrigin, seeOther } from "@/lib/auth/session";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  await (await getApi()).logout().catch(() => undefined);
  return seeOther("/login");
}
