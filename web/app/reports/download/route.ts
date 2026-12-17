import { ApiError } from "@/lib/api";
import { getApi } from "@/lib/api/server";
import { isSameOrigin } from "@/lib/auth/session";
import { isIsoDate } from "@/lib/url-state/period";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData();
  const from = String(form.get("from") ?? "");
  const weeks = Number(form.get("weeks") ?? 1);
  if (!isIsoDate(from) || !Number.isInteger(weeks) || weeks < 1 || weeks > 13) {
    return new Response("Choose a week to download.", { status: 400 });
  }
  try {
    const workbook = await (await getApi()).createWeeklyReportWorkbook(from, weeks);
    return new Response(Buffer.from(workbook.base64, "base64"), {
      headers: {
        "Content-Type": workbook.contentType,
        "Content-Disposition": `attachment; filename="${workbook.filename.replace(/[^\w.-]/g, "_")}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const status = error instanceof ApiError && error.status ? error.status : 502;
    return new Response(error instanceof ApiError ? error.message : "The report couldn't be created.", { status });
  }
}
