import { getApi } from "@/lib/api/server";
import { isSameOrigin, seeOther } from "@/lib/auth/session";
import { failure, formMonday, formNumber, formText, returnTo } from "@/lib/plan/target-form";
import { saveWeeks, targetRow, toStored } from "@/lib/plan/targets";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  const def = targetRow(formText(form, "row"));
  const week = formMonday(form, "week");
  const entered = def?.kind === "band" ? [formNumber(form, "min"), formNumber(form, "max")] : [formNumber(form, "value")];
  if (!def || !week || entered.some(value => value === null)) return seeOther(returnTo(form, "invalid"));
  try {
    await saveWeeks(await getApi(), def, new Map([[week, entered.map(value => toStored(def.kind, value!))]]));
    return seeOther(returnTo(form, "saved"));
  } catch (error) {
    return seeOther(returnTo(form, failure(error)));
  }
}
