"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import { actualObservationCsv } from "@/lib/actual-observation-report";
import { TimeRangeSelector, defaultRange } from "@/components/ui/time-range-selector";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/data-table/data-table";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { QueryRegion } from "@/components/states/query-region";
import { formatCurrency, formatDateTime } from "@/lib/format";

/** A small independent report; weekly targets and Excel keep their existing weekly scope. */
export function ActualObservationReportPanel() {
  const api = useApi();
  const { demo } = useDemoMode();
  const params = useSearchParams();
  const router = useRouter();
  const [fallback] = useState(defaultRange);
  const [exportError, setExportError] = useState<string | null>(null);
  const from = params.get("actualFrom") ?? fallback.from;
  const to = params.get("actualTo") ?? fallback.to;
  const query = useQuery({ queryKey:["actualObservationReport",demo,from,to], queryFn:({signal})=>api.getActualObservationReport(from,to,{signal}) });
  const report = query.data;
  function download() {
    if (!report || query.error || query.isFetching) return;
    setExportError(null);
    try {
      const url = URL.createObjectURL(new Blob([actualObservationCsv(report)],{type:"text/csv;charset=utf-8"}));
      const link = document.createElement("a"); link.href=url;
      link.download=`${demo ? "DEMO-" : ""}Goldys-actual-observations-${report.from}-${report.to}.csv`;
      link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch { setExportError("Couldn't create the CSV. Try downloading again."); }
  }
  return <section aria-labelledby="actual-observations-title" className="space-y-4 rounded-xl border p-4">
    <h2 id="actual-observations-title" className="text-lg font-semibold">Actual observations for any date range</h2>
    <p className="text-sm text-muted-foreground">Review up to 366 inclusive dates per window. Known subtotals can be incomplete; payments are not additional sales and invoice purchases are not COGS.</p>
    <TimeRangeSelector value={{from,to}} onChange={range=>{
      setExportError(null);
      const search = new URLSearchParams(params.toString());
      search.set("actualFrom",range.from); search.set("actualTo",range.to);
      router.replace(`/weekly-report?${search}`);
    }} />
    <QueryRegion query={query} subject="Actual observations report">
      {report ? <>
        <DataQualifications label="Actual observations report" scope={`${report.from} to ${report.to}`} notices={report.notices}>
          <p className="text-xs text-muted-foreground">{demo ? "DEMO · " : ""}{report.from} – {report.to} · {report.timezone} · {report.status} · Definition {report.definitionId} v{report.definitionVersion} · Generated {formatDateTime(report.generatedAt)}</p>
          <DataTable data={report.rows} pageSize={false} columns={[
            {accessorKey:"label",header:"Observed measure"},
            {id:"total",header:"Known subtotal (AUD)",cell:({row})=><span className="tabular-nums">{formatCurrency(row.original.total.series[0]?.points[0]?.value ?? null)}</span>},
            {id:"source",header:"Authority",cell:({row})=>row.original.total.provenance.trust?.authoritativeSource ?? "Mixed or unknown"},
            {id:"coverage",header:"Observed dates",cell:({row})=><span className="tabular-nums">{row.original.total.provenance.coverage?.observedDates.length ?? "Unknown"}</span>},
          ]} />
        </DataQualifications>
        <details className="rounded-md border p-3"><summary className="cursor-pointer text-sm font-medium">Daily observations and source qualifications</summary><div className="mt-3 space-y-5">{report.rows.map(row=><div key={row.daily.metric} className="space-y-2">
          <h3 className="text-sm font-medium">{row.label} · {row.unit}</h3>
          <p className="text-xs text-muted-foreground">{row.daily.metric} · {row.daily.provenance.sourceDomain} · Definition {row.daily.provenance.definitionVersion} · Calculation {row.daily.provenance.calculationVersion} · Trust {row.daily.provenance.trust?.state ?? "UNKNOWN"} · Freshness {row.daily.provenance.trust?.freshness ?? "UNKNOWN"}</p>
          <DataQualifications label={row.label} scope={`${report.from} to ${report.to}`} notices={[...row.daily.notices,...row.total.notices]}>
            <DataTable data={row.daily.series.flatMap(series=>series.points)} columns={[
              {accessorKey:"bucketStart",header:"Source date"},
              {accessorKey:"value",header:"Recorded AUD",cell:({row:point})=><span className="tabular-nums">{formatCurrency(point.original.value)}</span>},
              {accessorKey:"status",header:"Missing / zero status",cell:({row:point})=>point.original.status ?? "Recorded value"},
            ]} />
          </DataQualifications>
        </div>)}</div></details>
        <Button variant="outline" onClick={download} disabled={query.isFetching || !!query.error}>Download selected observations CSV</Button>
      </> : null}
    </QueryRegion>
    {exportError ? <p role="alert" className="text-sm text-destructive">{exportError}</p> : null}
  </section>;
}
