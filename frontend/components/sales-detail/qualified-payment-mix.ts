import type { DayCoverage } from "@/components/data-display/day-coverage-heatmap";
import type { PaymentImportQualification, PaymentMix } from "@/lib/api/types";
import type { Api } from "@/lib/api";


export async function loadQualifiedPaymentMix(
  api: Pick<Api, "getPaymentMix" | "getPaymentImportQualification">,
  from: string,
  to: string,
  signal?: AbortSignal,
) {
  const before = await api.getPaymentImportQualification(from, to, { signal });
  const mix = await api.getPaymentMix(from, to, { signal });
  const after = await api.getPaymentImportQualification(from, to, { signal });
  return { mix, qualification: before.unresolvedRows > 0 ? before : after };
}

export function paymentDayCoverage(
  qualification: Pick<PaymentImportQualification, "days" | "undatedRows">,
  mix: Pick<PaymentMix, "tradingDate">[],
  from: string,
  to: string,
): DayCoverage {
  const accepted = new Set(mix.map(row => row.tradingDate));
  return {
    from,
    to,
    days: qualification.days.map(day => ({ ...day, status: accepted.has(day.date) ? "partial" as const : "missing" as const })),
    undated: qualification.undatedRows,
    unit: ["payment import issue", "payment import issues"],
    statusLabels: { partial: "Some payments accepted", missing: "No accepted payments" },
  };
}
