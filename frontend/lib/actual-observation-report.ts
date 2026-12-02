import type { TimeSeriesMetricResult, MetricSeriesPoint } from "./api/types";

export interface ActualObservationReport {
  definitionId: string;
  definitionVersion: string;
  status: "LIVE_QUALIFIED";
  from: string;
  to: string;
  generatedAt: string;
  timezone: string;
  notices: string[];
  rows: { label: string; unit: string; daily: TimeSeriesMetricResult; total: TimeSeriesMetricResult }[];
}

/** One CSV record per daily/total point, preserving the exact fetched snapshot and provenance. */
export function actualObservationCsv(report: ActualObservationReport): string {
  const text = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;
  const headers = ["Definition", "Report version", "Report status", "Generated at", "Timezone", "From", "To", "Metric", "Field", "Unit", "Grain", "Date", "Value", "Missing status", "Provenance", "Qualifications"];
  const rows = report.rows.flatMap(row => [row.daily, row.total].flatMap(result => result.series.flatMap(series => series.points.map(point => [
    text(report.definitionId), text(report.definitionVersion), text(report.status), text(report.generatedAt), text(report.timezone), text(report.from), text(report.to), text(result.metric), text(row.label), text(row.unit), text(result.provenance.grain), text(point.bucketStart),
    point.value ?? "", text(point.status ?? ""), text(JSON.stringify(result.provenance)), text([...report.notices, ...result.notices].join("; ")),
  ].join(",")))));
  return [headers.join(","), ...rows].join("\r\n");
}

const fields = [
  ["sales.net", "Sales excluding evidenced GST", "resolved_daily_sales"],
  ["sales.gst", "Evidenced GST", "resolved_daily_sales"],
  ["sales.gross", "Sales including GST", "resolved_daily_sales"],
  ["payments.amount", "Recorded payments (not additional sales)", "resolved_payment_day"],
  ["inventory.purchases", "Invoice purchases (not COGS)", "resolved_inventory_day"],
] as const;

/** Sparse dated fixture: zero, unresolved, absent and conflicting evidence remain distinct. */
export function demoActualObservationReport(from: string, to: string): ActualObservationReport {
  const start = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`);
  const count = (end - start) / 86400000 + 1;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || !Number.isInteger(count) || count < 1 || count > 366 || new Date(start).toISOString().slice(0,10)!==from || new Date(end).toISOString().slice(0,10)!==to)
    throw new Error("Select an inclusive range of 1–366 days; review longer history in separate windows");
  const dates = Array.from({ length: count }, (_, index) => new Date(start + index * 86400000).toISOString().slice(0, 10));
  return {
    definitionId: "actual-observations", definitionVersion: "1", status: "LIVE_QUALIFIED", from, to,
    generatedAt: new Date().toISOString(), timezone: "Australia/Melbourne",
    notices: ["DEMO — sparse observations, not production evidence or an issued report.", "Known subtotals only. Missing dates are not zero; source completeness is unverified.", "Payments are not additional sales; purchases are not COGS. Review longer history in separate windows of at most 366 days."],
    rows: fields.map(([metric, label, sourceDomain], index) => {
      const points: MetricSeriesPoint[] = dates.map(date => date === "2026-12-01" ? {bucketStart:date,value:null,status:"UNRESOLVED"} : date === "2026-11-30" ? {bucketStart:date,value:0,status:"ZERO"} : date === "2026-12-02" ? {bucketStart:date,value:(index+1)*11,status:null} : {bucketStart:date,value:null,status:"NOT_RECEIVED"});
      const coverage = {from,to,observedDates:points.filter(p=>p.value!==null).map(p=>p.bucketStart),unresolvedDates:points.filter(p=>p.status==="UNRESOLVED").map(p=>p.bucketStart),absentDates:points.filter(p=>p.status==="NOT_RECEIVED").map(p=>p.bucketStart),expectedTradingPopulationKnown:false};
      const known = points.filter(p=>p.value!==null);
      const value = known.length ? known.reduce((sum,p)=>sum+Number(p.value),0) : null;
      const result = (grain:"DAY"|"TOTAL"): TimeSeriesMetricResult => ({metric,series:[{dimensionValue:null,points:grain==="DAY"?points:[{bucketStart:from,value,status:value===null ? coverage.unresolvedDates.length ? "UNRESOLVED" : "NOT_RECEIVED" : value===0 ? "ZERO" : null}]}],notices:["Demo source coverage unverified; conflicting observations require review."],provenance:{metric,definitionVersion:"1",range:{from,to,calendar:"CALENDAR"},grain,sourceDomain,dataFreshness:null,missingPeriods:[...coverage.unresolvedDates,...coverage.absentDates].sort(),calculationVersion:"1",coverage,trust:{state:"CONFLICTED",freshness:"UNKNOWN",authoritativeSource:null,resolvedAt:null,lastIngestionAt:null,threshold:null}}});
      return {label,unit:"AUD",daily:result("DAY"),total:result("TOTAL")};
    }),
  };
}
