import { openTableInputSchema } from "@/lib/api/opentable";
import { getApi } from "@/lib/api/server";
import { isSameOrigin } from "@/lib/auth/session";
import { failure } from "../respond";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const input = openTableInputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ code: "VALIDATION_FAILED", message: "That input can't be sent." }, { status: 400 });
  try {
    await (await getApi()).sendOpenTableInput(input.data);
    return new Response(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
}
