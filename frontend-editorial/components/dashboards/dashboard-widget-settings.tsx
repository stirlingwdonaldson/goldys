"use client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SavedWidget } from "@/lib/api/types";
import { metricLabel, type MetricIndex } from "./dashboard-blocks";
export function DashboardChoice({ label, value, options, onChange }: {label:string;value:string;options:{value:string;label:string}[];onChange:(value:string)=>void}) {
  return <div className="space-y-2"><Label>{label}</Label><Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label}><SelectValue /></SelectTrigger><SelectContent>{options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select></div>;
}
function displayTypes(widget: SavedWidget, metrics?: MetricIndex): string[] {
  if (widget.savedQueryId) return ["query"];
  if (widget.queries.length > 1) return ["time-series","bar-chart","table"];
  const single = widget.queries[0] ? metrics?.get(widget.queries[0].metric)?.renderTypes : undefined;
  if (single?.length) return single;
  return widget.renderType === "ranked-list" ? ["ranked-list"] : ["stat","time-series","bar-chart","table"];
}
export function DashboardWidgetSettings({ widget, onChange, metrics }: {widget:SavedWidget;onChange:(patch:Partial<SavedWidget>)=>void;metrics?:MetricIndex}) {
  const types = displayTypes(widget, metrics);
  const labels: Record<string,string> = {stat:"Single figure","time-series":"Line chart","bar-chart":"Bar chart",table:"Table","ranked-list":"Ranked list",query:"Saved report"};
  return <div className="space-y-6">
    <DashboardChoice label="Display" value={widget.renderType} options={types.map(value=>({value,label:labels[value]}))} onChange={renderType=>onChange({renderType})}/>
    <DashboardChoice label="Width" value={String(widget.layout.w)} options={[{value:"4",label:"One third"},{value:"6",label:"Half page"},{value:"12",label:"Full page"},...(![4,6,12].includes(widget.layout.w)?[{value:String(widget.layout.w),label:"Custom width"}]:[])]} onChange={w=>onChange({layout:{...widget.layout,w:Number(w)}})}/>
    {widget.savedQueryId ? <p className="text-sm text-muted-foreground">This report uses its saved filters. Dashboard dates and comparisons do not apply.</p> : widget.queries.map((q,index)=><fieldset key={index} className="space-y-4 rounded-lg border p-4"><legend className="px-1 text-sm font-medium">{metricLabel(q.metric, metrics)}</legend>{metrics?.get(q.metric)?.definition ? <p className="text-xs text-muted-foreground">{metrics.get(q.metric)?.definition}</p> : null}<p className="text-xs text-muted-foreground">These dates apply unless a dashboard period is set.</p>{q.comparison ? <div className="space-y-2"><p className="text-sm text-muted-foreground">This saved comparison is unsupported: {q.comparison}.</p><Button variant="outline" size="sm" onClick={() => onChange({queries: widget.queries.map((v,i) => i === index ? {...v, comparison: null} : v)})}>Remove comparison</Button></div> : null}<div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor={`block-from-${index}`}>From</Label><DatePicker aria-label={`${metricLabel(q.metric, metrics)} from`} id={`block-from-${index}`} value={q.range.from} max={q.range.to} onChange={from=>onChange({queries:widget.queries.map((v,i)=>i===index?{...v,range:{...v.range,from}}:v)})}/></div><div className="space-y-2"><Label htmlFor={`block-to-${index}`}>To</Label><DatePicker aria-label={`${metricLabel(q.metric, metrics)} to`} id={`block-to-${index}`} value={q.range.to} min={q.range.from} onChange={to=>onChange({queries:widget.queries.map((v,i)=>i===index?{...v,range:{...v.range,to}}:v)})}/></div></div></fieldset>)}
    <p className="text-xs leading-relaxed text-muted-foreground">Reports refresh after saving and when you reopen the dashboard. Each viewer’s data permissions still apply.</p>
  </div>;
}
