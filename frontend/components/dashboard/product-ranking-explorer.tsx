"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import type { ProductRankingSelection, SourceProductRanking } from "@/lib/api/types";
import { productRankingCsv } from "@/lib/product-ranking-export";
import { TimeRangeSelector, defaultRange } from "@/components/ui/time-range-selector";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { QueryRegion } from "@/components/states/query-region";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { DataTable } from "@/components/data-table/data-table";
import { formatCurrency, formatNumber, formatDateTime } from "@/lib/format";

type Row = SourceProductRanking["items"][number];

/** Owner/manager history review: source population and basis stay visible beside every result. */
export function ProductRankingExplorer() {
  const api = useApi();
  const { demo } = useDemoMode();
  const exportRequest = useRef<AbortController | null>(null);
  const [draftName,setDraftName] = useState("");
  const [selection,setSelection] = useState<ProductRankingSelection>(() => ({ source: "LIGHTSPEED", ...defaultRange(), name:null, order:"REVENUE", page:0, limit:20 }));
  const [exporting,setExporting] = useState(false);
  const [exportError,setExportError] = useState<string | null>(null);
  useEffect(() => () => { exportRequest.current?.abort(); },[demo,selection]);
  const update = (patch: Partial<ProductRankingSelection>) => { setExportError(null); setSelection(previous => ({...previous,...patch,page:0})); };
  const query = useQuery({queryKey:["sourceProductRankings",demo,selection], queryFn:({signal})=>api.getProductRankings(selection,{signal})});
  const result = query.data;
  async function download() {
    const controller = new AbortController(); exportRequest.current=controller;
    setExporting(true); setExportError(null);
    try {
      const snapshot = await api.getProductRankings(selection,{export:true,signal:controller.signal});
      if(controller.signal.aborted) return;
      const url = URL.createObjectURL(new Blob([productRankingCsv(snapshot)],{type:"text/csv;charset=utf-8"}));
      const link = document.createElement("a"); link.href=url; link.download=`product-ranking-${selection.source}-${selection.from}-${selection.to}.csv`; link.click(); URL.revokeObjectURL(url);
    } catch (error) { if(!controller.signal.aborted) setExportError(error instanceof Error ? error.message : "Export unavailable"); }
    finally { setExporting(false); }
  }
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">Review each source separately. Overlapping feeds are never added together.</p>
    <div className="flex flex-wrap items-end gap-3">
      <ToggleGroup type="single" variant="outline" attached aria-label="Ranking source" value={selection.source} onValueChange={value=>{if(value) update({source:value as ProductRankingSelection["source"]});}}><ToggleGroupItem value="LIGHTSPEED">Lightspeed</ToggleGroupItem><ToggleGroupItem value="CTB">Cooking the Books</ToggleGroupItem></ToggleGroup>
      <TimeRangeSelector value={selection} onChange={update} />
      <ToggleGroup type="single" variant="outline" attached aria-label="Rank by" value={selection.order} onValueChange={value=>{if(value) update({order:value as ProductRankingSelection["order"]});}}><ToggleGroupItem value="REVENUE">Revenue</ToggleGroupItem><ToggleGroupItem value="SIGNED_UNITS">Signed units</ToggleGroupItem></ToggleGroup>
      <div className="space-y-1"><Label htmlFor="ranking-name">Product name contains</Label><Input id="ranking-name" value={draftName} maxLength={100} onChange={event=>setDraftName(event.target.value)} /><Button variant="outline" onClick={()=>update({name:draftName || null})}>Apply name filter</Button></div>
    </div>
    <QueryRegion query={query} subject="Source product rankings">
      {result ? <DataQualifications label={`${result.selection.source} product rankings`} scope={`${result.selection.from} to ${result.selection.to}`} notices={result.notices}>
        <p className="mb-3 text-sm">{result.selection.source} · {result.basis === "NET_REVENUE" ? "Net revenue" : "Gross revenue"} · Generated {formatDateTime(result.generatedAt)} · {result.observedDays} observed dates · {result.matchingGroups} matching source groups</p>
        <DataTable<Row, unknown> data={result.items} pageSize={false} columns={[
          {accessorKey:"name",header:"Product / modifier",cell:({row})=><span title={row.original.identity}>{row.original.name ?? "Name unavailable"}<span className="block max-w-72 truncate text-xs text-muted-foreground">{sourceGroupLabel(row.original.identity)}</span></span>},
          {accessorKey:"signedUnits",header:"Signed units",cell:({row})=><span className="tabular-nums">{formatNumber(row.original.signedUnits,2)}</span>},
          {accessorKey:"revenue",header:result.basis === "NET_REVENUE" ? "Net revenue" : "Gross revenue",cell:({row})=><span className="tabular-nums">{formatCurrency(row.original.revenue)}</span>},
          {accessorKey:"observedDays",header:"Observed dates"},
        ]} />
        {result.items.length === 0 ? <p className="text-sm text-muted-foreground">No matching retained observations. This does not mean zero sales.</p> : null}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={selection.page===0} onClick={()=>setSelection(previous=>({...previous,page:previous.page-1}))}>Previous</Button>
          <span className="text-sm tabular-nums">Page {selection.page+1}</span>
          <Button variant="outline" disabled={(selection.page+1)*selection.limit>=result.matchingGroups} onClick={()=>setSelection(previous=>({...previous,page:previous.page+1}))}>Next</Button>
          <Button variant="outline" disabled={exporting || !!query.error || result.items.length===0} onClick={()=>void download()}>{exporting ? "Exporting…" : "Export fresh full ranking"}</Button>
        </div>
      </DataQualifications> : null}
    </QueryRegion>
    {exportError ? <p role="alert" className="text-sm text-destructive">Export unavailable: {exportError}</p> : null}
  </div>;
}

function sourceGroupLabel(identity: string): string {
  try {
    const parts: unknown = JSON.parse(identity);
    if (Array.isArray(parts) && parts.length===5) return [parts[0] ? `Site ${parts[0]}` : "Site unobserved",parts[1] ? `Product ${parts[1]}` : null,parts[2] ? `SKU ${parts[2]}` : null,parts[4]].filter(Boolean).join(" · ");
    return "Selected CTB name alias";
  } catch { return "Source product group"; }
}
