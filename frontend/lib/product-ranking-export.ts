import type { SourceProductRanking } from "./api/types";

/** Export the exact all-page API snapshot with its source, basis and qualifications. */
export function productRankingCsv(result: SourceProductRanking): string {
  const text = (value: string | null) => {
    const safe = value && /^\s*[=+\-@]/.test(value) ? `'${value}` : value ?? "";
    return `"${safe.replaceAll('"', '\"\"')}"`;
  };
  const headers = ["Generated at", "Source", "From", "To", "Order", "Revenue basis", "Product", "Source identity", "Signed units", "Revenue AUD", "Observed days", "Observations", "Qualifications"];
  const rows = result.items.map(row => [text(result.generatedAt), text(result.selection.source), text(result.selection.from), text(result.selection.to), text(result.selection.order), text(result.basis), text(row.name), text(row.identity), row.signedUnits ?? "", row.revenue ?? "", row.observedDays, row.observations, text(result.notices.join("; "))].join(","));
  if (!rows.length) rows.push([text(result.generatedAt), text(result.selection.source),text(result.selection.from),text(result.selection.to),text(result.selection.order),text(result.basis),"","","","","","",text(result.notices.join("; "))].join(","));
  return [headers.join(","), ...rows].join("\r\n");
}
