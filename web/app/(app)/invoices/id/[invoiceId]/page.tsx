import { redirect } from "next/navigation";
import { withStockState } from "@/lib/url-state/parsers";

export default async function InvoiceByIdRedirect({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params;
  redirect(withStockState("/stock", { tab: "invoices", record: `iid:${decodeURIComponent(invoiceId)}` }));
}
