import { redirect } from "next/navigation";
import { withStockState } from "@/lib/url-state/parsers";

export default async function InvoiceRedirect({ params }: { params: Promise<{ invoiceNumber: string }> }) {
  const { invoiceNumber } = await params;
  redirect(withStockState("/stock", { tab: "invoices", record: `i:${decodeURIComponent(invoiceNumber)}` }));
}
