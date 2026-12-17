import { getApi } from "@/lib/api/server";
import { isSameOrigin, seeOther } from "@/lib/auth/session";
import { failure, formMonday, formNumber, formText, returnTo } from "@/lib/plan/target-form";
import { fillValues, lastYearActuals, saveWeeks, targetRow, type FillRule } from "@/lib/plan/targets";
import { addDays } from "@/lib/url-state/period";

function rule(form: FormData, band: boolean): FillRule | null {
  switch (formText(form, "rule")) {
    case "set": {
      const values = band ? [formNumber(form, "min"), formNumber(form, "max")] : [formNumber(form, "value")];
      return values.every(value => value !== null) ? { kind: "set", values: values as number[] } : null;
    }
    case "step": {
      const from = formNumber(form, "stepFrom"), to = formNumber(form, "stepTo");
      return band || from === null || to === null ? null : { kind: "step", from, to };
    }
    case "lastYear": {
      const percent = formNumber(form, "percent");
      return percent === null ? null : { kind: "lastYear", percent };
    }
    default:
      return null;
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  const def = targetRow(formText(form, "row"));
  const from = formMonday(form, "from"), to = formMonday(form, "to");
  const chosen = def ? rule(form, def.kind === "band") : null;
  if (!def || !from || !to || from > to || !chosen || (chosen.kind === "lastYear" && !def.actualRow)) {
    return seeOther(returnTo(form, "invalid"));
  }
  const weeks: string[] = [];
  for (let week = from; week <= to && weeks.length < 53; week = addDays(week, 7)) weeks.push(week);
  try {
    const api = await getApi();
    const lastYear = chosen.kind === "lastYear" ? await lastYearActuals(api, def, weeks) : [];
    const values = fillValues(chosen, def, weeks, lastYear);
    await saveWeeks(api, def, values);
    return seeOther(returnTo(form, values.size === weeks.length ? "filled" : "filledSome"));
  } catch (error) {
    return seeOther(returnTo(form, failure(error)));
  }
}
