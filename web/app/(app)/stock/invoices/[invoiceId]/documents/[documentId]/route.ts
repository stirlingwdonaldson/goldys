import { ApiError } from "@/lib/api";
import { getApi } from "@/lib/api/server";

const FAILURES: Record<number, string> = {
  401: "Sign in to Goldy's to see this PDF.",
  403: "You can't see this PDF. An owner can give you access.",
  404: "This PDF isn't linked to the invoice any more.",
};

export async function GET(request: Request, ctx: RouteContext<"/stock/invoices/[invoiceId]/documents/[documentId]">) {
  const { invoiceId, documentId } = await ctx.params;
  const disposition = new URL(request.url).searchParams.has("download") ? "attachment" : "inline";
  try {
    const pdf = await (await getApi()).getInvoiceDocumentPdf(invoiceId, documentId, disposition, request.signal);
    const headers = new Headers({
      "Content-Type": pdf.contentType,
      "Content-Disposition": pdf.contentDisposition ?? `${disposition}; filename="invoice.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (pdf.contentLength) headers.set("Content-Length", pdf.contentLength);
    return new Response(pdf.body, { headers });
  } catch (error) {
    const status = error instanceof ApiError && error.status && error.status >= 400 ? error.status : 502;
    return new Response(FAILURES[status] ?? "Goldy's couldn't fetch this PDF. Try again shortly.", {
      status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
