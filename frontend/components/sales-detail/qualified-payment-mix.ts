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
