"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, GripVertical, Plus, Settings2, Trash2, Type, Heading2, ChartNoAxesCombined } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Command, CommandInput, CommandList, CommandGroup, CommandItem, CommandEmpty } from "@/components/ui/command";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { PermissionDenied } from "@/components/states/permission-denied";
import { WidgetRenderer } from "@/components/widgets/widget-renderer";
import type { DashboardTemplate, RenderedWidget, SavedWidget, SavedQuerySummary } from "@/lib/api/types";

export const isTextBlock = (w: SavedWidget) => w.renderType === "heading" || w.renderType === "text";
export function blockLabel(w: SavedWidget) {
  if (isTextBlock(w)) return w.renderType === "heading" ? "Heading" : "Text";
  if (w.savedQueryId) return "Saved report";
  return w.queries.map(q => metricLabel(q.metric)).join(" + ") || "Reporting widget";
}
const metricLabels: Record<string, string> = {
  "sales.gross": "Gross sales", "sales.net": "Net sales", "reservations.covers": "Booked covers",
  "reservations.bookings": "Bookings", "inventory.purchases": "Invoice purchases", "inventory.wastage": "Recorded wastage",
  "labour.cost": "Recorded wages", "labour.scheduled_hours": "Scheduled hours", "labour.actual_hours": "Actual hours",
  "labour.hours_variance": "Hours variance", "labour.foh_percent": "FOH wages / sales",
};
export function metricLabel(metric: string) { return metricLabels[metric] ?? metric.replaceAll(/[._]/g, " "); }

export function DashboardBlocks({ widgets, rendered, editing, stale, patch, move, duplicate, remove, configure, add, loading, failed }: {
  widgets: SavedWidget[]; rendered: RenderedWidget[]; editing: boolean; stale: (w: SavedWidget) => boolean;
  patch: (id: string, patch: Partial<SavedWidget>) => void; move: (id: string, direction: -1 | 1) => void;
  duplicate: (id: string) => void; remove: (id: string) => void; configure: (id: string) => void; add: () => void;
  loading: boolean; failed: boolean;
}) {
  const [announcement, setAnnouncement] = useState("");
  return <div className="space-y-5">
    <p className="sr-only" role="status">{announcement}</p>
    <ol className="grid grid-cols-1 gap-x-5 gap-y-6 md:grid-cols-12" aria-label="Dashboard blocks">
      {widgets.map((w, index) => {
        const result = rendered.find(r => r.widgetId === w.id);
        const text = isTextBlock(w);
        return <li key={w.id} style={{"--block-span": text ? 12 : w.layout.w} as React.CSSProperties} className="group relative min-w-0 md:[grid-column:span_var(--block-span)]">
          {editing ? <div className="mb-1 flex items-center gap-1 text-muted-foreground">
            {                                                                                  }
            <DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-8 w-8" data-block-actions aria-label={`Block ${index + 1} actions`}><GripVertical className="size-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {!text ? <DropdownMenuItem onSelect={() => configure(w.id)}><Settings2 className="mr-2 size-4" />Configure widget</DropdownMenuItem> : null}
                <DropdownMenuItem disabled={index === 0} onSelect={() => { move(w.id, -1); setAnnouncement(`Block moved to position ${index}.`); }}><ArrowUp className="mr-2 size-4" />Move up</DropdownMenuItem>
                <DropdownMenuItem disabled={index === widgets.length - 1} onSelect={() => { move(w.id, 1); setAnnouncement(`Block moved to position ${index + 2}.`); }}><ArrowDown className="mr-2 size-4" />Move down</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => duplicate(w.id)}><Copy className="mr-2 size-4" />Duplicate block</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => remove(w.id)}><Trash2 className="mr-2 size-4" />Delete block</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="text-xs">{blockLabel(w)}</span>
            {!text ? <Button variant="ghost" size="sm" className="ml-auto h-8 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100" onClick={() => configure(w.id)}>Configure</Button> : null}
          </div> : null}
          {text ? editing ? w.renderType === "heading" ?
            <Input data-block-input aria-label={`Heading ${index + 1}`} placeholder="Section heading" maxLength={200} value={w.content ?? ""} onChange={e => patch(w.id, { content: e.target.value })} className="border-transparent bg-transparent px-2 text-xl md:text-xl font-semibold shadow-none hover:border-input focus-visible:border-input" /> :
            <Textarea data-block-input aria-label={`Text ${index + 1}`} placeholder="Add context for the people reading this dashboard…" maxLength={5000} value={w.content ?? ""} onChange={e => patch(w.id, { content: e.target.value })} className="min-h-16 resize-y border-transparent bg-transparent px-2 leading-relaxed shadow-none hover:border-input" /> :
            w.renderType === "heading" ? <h2 className="break-words text-xl font-semibold tracking-tight">{w.content}</h2> : <p className="max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{w.content}</p>
            : stale(w) ? <div className="rounded-xl border border-dashed p-6"><h3 className="text-sm font-medium">{blockLabel(w)}</h3><p className="mt-2 text-sm text-muted-foreground">Save changes to load this report.</p></div>
            : result?.deniedResource ? <PermissionDenied subject={metricLabel(result.deniedResource)} />
            : result?.widget ? <DataQualifications label={result.widget.title} scope={result.widget.id} notices={result.notices}><WidgetRenderer widget={result.widget} trust={result.trust} /></DataQualifications>
            : <DataQualifications label={blockLabel(w)} scope={w.id} notices={result?.notices}><div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">{loading ? "Loading report…" : failed ? "Report unavailable. Retry loading above." : "No report available."}</div></DataQualifications>}
        </li>;
      })}
    </ol>
    {!widgets.length ? <div className="py-12 text-center"><h2 className="text-lg font-medium">A clear view of your week</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{editing ? "Start with a heading, add a note, then choose the reports you need." : "This dashboard has no content yet."}</p></div> : null}
    {editing ? <Button variant="ghost" onClick={add} className="w-full justify-start gap-3 border border-dashed py-6 text-muted-foreground"><Plus className="size-4" />Add block<span className="ml-auto text-xs">Type / on the canvas</span></Button> : null}
  </div>;
}

export function DashboardBlockPicker({ open, onOpenChange, templates, queries, add, error, retry }: {
  open: boolean; onOpenChange: (open: boolean) => void; templates: DashboardTemplate[]; queries: SavedQuerySummary[];
  add: (widget: Omit<SavedWidget, "id">) => void; error?: string; retry: () => void;
}) {
  const focusAdded = useRef<"text" | "widget" | null>(null);
  function choose(widget: Omit<SavedWidget, "id">) {
    focusAdded.current = widget.renderType === "heading" || widget.renderType === "text" ? "text" : "widget";
    add(widget);
  }
  const choices = new Map<string, SavedWidget>();
  for (const template of templates) for (const widget of template.widgets) choices.set(JSON.stringify([widget.renderType, widget.queries.map(q => q.metric)]), widget);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent onCloseAutoFocus={event => {
    if (!focusAdded.current) return;
    const nodes = document.querySelectorAll<HTMLElement>(focusAdded.current === "text" ? "[data-block-input]" : "[data-block-actions]");
    const target = nodes.item(nodes.length - 1);
    if (target) { event.preventDefault(); target.focus(); }
    focusAdded.current = null;
  }} className="gap-3 p-0 sm:max-w-lg"><DialogHeader className="px-5 pt-5"><DialogTitle>Add a block</DialogTitle><DialogDescription>Build a useful reading order with context and reports.</DialogDescription></DialogHeader>
    <Command><CommandInput placeholder="Search headings, notes, sales, labour…" aria-label="Search blocks" /><CommandList className="max-h-96">
      <CommandEmpty>No matching blocks. Try “sales” or “text”.</CommandEmpty>
      <CommandGroup heading="Page content">
        <CommandItem onSelect={() => choose({renderType: "heading", content: "", queries: [], layout: {w:12,h:1}})}><Heading2 />Heading</CommandItem>
        <CommandItem onSelect={() => choose({renderType: "text", content: "", queries: [], layout: {w:12,h:1}})}><Type />Text · notes and context</CommandItem>
      </CommandGroup>
      <CommandGroup heading="Reporting widgets">{[...choices].map(([key,w]) => <CommandItem key={key} value={`${blockLabel(w)} ${w.renderType}`} onSelect={() => choose({...structuredClone(w), layout: {w:6,h:2}})}><ChartNoAxesCombined /><span>{blockLabel(w)}<span className="ml-2 text-xs text-muted-foreground">{w.renderType === "table" ? "Table" : "Trend"}</span></span></CommandItem>)}</CommandGroup>
      {queries.length ? <CommandGroup heading="Saved reports">{queries.map(q => <CommandItem key={q.id} value={`saved ${q.title}`} onSelect={() => choose({renderType:"query",queries:[],savedQueryId:q.id,layout:{w:12,h:2}})}>{q.title}</CommandItem>)}</CommandGroup> : null}
    </CommandList></Command>
    {error ? <div role="alert" className="px-5 pb-4 text-sm">{error}<Button variant="link" onClick={retry}>Retry</Button></div> : null}
  </DialogContent></Dialog>;
}
