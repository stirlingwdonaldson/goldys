"use client";

import { useRef, useState } from "react";
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent, type DragOverEvent } from "@dnd-kit/core";
import { SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, Copy, GripVertical, Lock, Plus, Settings2, Trash2, Type, Heading2, ChartNoAxesCombined } from "lucide-react";
import { cn } from "@/lib/utils";
import { BlockWidthHandle } from "./block-width-handle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Command, CommandInput, CommandList, CommandGroup, CommandItem, CommandEmpty } from "@/components/ui/command";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { PermissionDenied } from "@/components/states/permission-denied";
import { WidgetRenderer } from "@/components/widgets/widget-renderer";
import type { DashboardMetric, DashboardTemplate, MetricQuery, RenderedWidget, SavedWidget, SavedQuerySummary } from "@/lib/api/types";

export const isTextBlock = (w: SavedWidget) => w.renderType === "heading" || w.renderType === "text";
export type MetricIndex = ReadonlyMap<string, DashboardMetric>;
export function blockLabel(w: SavedWidget, metrics?: MetricIndex) {
  if (isTextBlock(w)) return w.renderType === "heading" ? "Heading" : "Text";
  if (w.savedQueryId) return "Saved report";
  return w.queries.map(q => metricLabel(q.metric, metrics)).join(" + ") || "Reporting widget";
}
export function metricLabel(metric: string, metrics?: MetricIndex) { return metrics?.get(metric)?.name ?? metric.replaceAll(/[._]/g, " "); }

type DropSide = "before" | "after";
type BlockHandle = { ref: (node: HTMLElement | null) => void; onPointerDown?: (event: React.PointerEvent) => void };

export function DashboardBlocks({ widgets, rendered, editing, stale, staleMessage, patch, move, reorder, duplicate, remove, configure, insert, loading, failed, metrics }: {
  metrics?: MetricIndex;
  widgets: SavedWidget[]; rendered: RenderedWidget[]; editing: boolean; stale: (w: SavedWidget) => boolean; staleMessage: string;
  patch: (id: string, patch: Partial<SavedWidget>) => void; move: (id: string, direction: -1 | 1) => void;
  reorder: (id: string, overId: string) => void;
  duplicate: (id: string) => void; remove: (id: string) => void; configure: (id: string) => void;
  insert: (at: number, replaceId?: string) => void;
  loading: boolean; failed: boolean;
}) {
  const [announcement, setAnnouncement] = useState("");
  const [drop, setDrop] = useState<{ id: string; side: DropSide } | null>(null);
  const draggedAt = useRef(0);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const position = (id: string) => widgets.findIndex(w => w.id === id);

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || over.id === active.id) { setDrop(null); return; }
    setDrop({ id: String(over.id), side: position(String(active.id)) < position(String(over.id)) ? "after" : "before" });
  }
  function onDragEnd({ active, over }: DragEndEvent) {
    draggedAt.current = Date.now();
    setDrop(null);
    if (!over || over.id === active.id) return;
    reorder(String(active.id), String(over.id));
    setAnnouncement(`Block moved to position ${position(String(over.id)) + 1}.`);
  }

  return <div className="space-y-5">
    <p className="sr-only" role="status">{announcement}</p>
    <DndContext sensors={sensors} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => setDrop(null)}
      accessibility={{ screenReaderInstructions: { draggable: "Drag to reorder this block, or open its menu and choose Move up or Move down." },
        announcements: {
          onDragStart: ({ active }) => `Picked up block ${position(String(active.id)) + 1}.`,
          onDragOver: ({ over }) => over ? `Over block ${position(String(over.id)) + 1}.` : "Not over a block.",
          onDragEnd: ({ over }) => over ? `Dropped at block ${position(String(over.id)) + 1}.` : "Dropped.",
          onDragCancel: () => "Move cancelled.",
        } }}>
    <SortableContext items={widgets.map(w => w.id)} strategy={() => null}>
    <ol data-block-grid className="grid grid-cols-1 gap-x-5 gap-y-6 md:grid-cols-12" aria-label="Dashboard blocks">
      {widgets.map((w, index) => {
        const result = rendered.find(r => r.widgetId === w.id);
        const text = isTextBlock(w);
        const span = text ? 12 : w.layout.w;
        return <SortableBlock key={w.id} id={w.id} span={span} disabled={!editing} drop={drop?.id === w.id ? drop.side : null}>{handle => <>
          {editing ? <div className="mb-1 flex items-center gap-1 text-muted-foreground">
            <Button size="icon" variant="ghost" className="h-8 w-8 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100" aria-label={`Insert block after block ${index + 1}`} onClick={() => insert(index + 1)}><Plus className="size-4" /></Button>
            <BlockMenu index={index} count={widgets.length} text={text} handle={handle} recentlyDragged={() => Date.now() - draggedAt.current < 250}
              configure={() => configure(w.id)} duplicate={() => duplicate(w.id)} remove={() => remove(w.id)}
              move={direction => { move(w.id, direction); setAnnouncement(`Block moved to position ${index + 1 + direction}.`); }} />
            <span className="text-xs">{blockLabel(w, metrics)}</span>
            {!text ? <Button variant="ghost" size="sm" className="ml-auto h-8 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100" onClick={() => configure(w.id)}>Configure</Button> : null}
          </div> : null}
          {text ? editing ? <TextBlockInput widget={w} index={index} onChange={content => patch(w.id, { content })}
              onSlash={() => insert(index, w.id)} onRemoveEmpty={() => remove(w.id)} /> :
            w.renderType === "heading" ? <h2 className="break-words text-xl font-semibold tracking-tight">{w.content}</h2> : <p className="max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{w.content}</p>
            : stale(w) ? <div className="rounded-md border border-dashed p-6"><h3 className="text-sm font-medium">{blockLabel(w, metrics)}</h3><p className="mt-2 text-sm text-muted-foreground">{staleMessage}</p></div>
            : result?.deniedResource ? <PermissionDenied subject={metricLabel(result.deniedResource)} />
            : result?.widget ? <DataQualifications label={result.widget.title} scope={result.widget.id} notices={result.notices}><WidgetRenderer widget={result.widget} trust={result.trust} /></DataQualifications>
            : <DataQualifications label={blockLabel(w, metrics)} scope={w.id} notices={result?.notices}><div className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">{loading ? "Loading report…" : failed ? "Report unavailable. Retry loading above." : "No report available."}</div></DataQualifications>}
          {editing && !text ? <BlockWidthHandle width={w.layout.w} label={`Block ${index + 1} width`} onChange={width => patch(w.id, { layout: { ...w.layout, w: width } })} /> : null}
        </>}</SortableBlock>;
      })}
    </ol>
    </SortableContext>
    </DndContext>
    {!widgets.length ? <div className="py-12 text-center"><h2 className="text-lg font-medium">A clear view of your week</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{editing ? "Start with a heading, add a note, then choose the reports you need." : "This dashboard has no content yet."}</p></div> : null}
    {editing ? <Button variant="ghost" onClick={() => insert(widgets.length)} className="w-full justify-start gap-3 border border-dashed py-6 text-muted-foreground"><Plus className="size-4" />Add block<span className="ml-auto text-xs">Type / on the canvas</span></Button> : null}
  </div>;
}

function SortableBlock({ id, span, disabled, drop, children }: {
  id: string; span: number; disabled: boolean; drop: DropSide | null; children: (handle: BlockHandle) => React.ReactNode;
}) {
  const { setNodeRef, setActivatorNodeRef, listeners, transform, isDragging } = useSortable({ id, disabled });
  const horizontal = span === 12;
  return <li ref={setNodeRef} data-block-id={id} style={{"--block-span": span, transform: CSS.Translate.toString(transform)} as React.CSSProperties}
    className={cn("group relative min-w-0 md:[grid-column:span_var(--block-span)]", isDragging && "z-10 rounded-md bg-background opacity-80 shadow-lg")}>
    {drop ? <span aria-hidden className={cn("pointer-events-none absolute rounded-full bg-ring",
      horizontal ? cn("inset-x-0 h-0.5", drop === "before" ? "-top-3" : "-bottom-3") : cn("inset-y-0 w-0.5", drop === "before" ? "-left-2.5" : "-right-2.5"))} /> : null}
    {children({ ref: setActivatorNodeRef, onPointerDown: listeners?.onPointerDown as BlockHandle["onPointerDown"] })}
  </li>;
}

function BlockMenu({ index, count, text, handle, recentlyDragged, configure, move, duplicate, remove }: {
  index: number; count: number; text: boolean; handle: BlockHandle; recentlyDragged: () => boolean;
  configure: () => void; move: (direction: -1 | 1) => void; duplicate: () => void; remove: () => void;
}) {
  const [open, setOpen] = useState(false);
  return <DropdownMenu modal={false} open={open} onOpenChange={setOpen}><DropdownMenuTrigger asChild>
    <Button ref={handle.ref} size="icon" variant="ghost" className="h-8 w-8 cursor-grab touch-none active:cursor-grabbing" data-block-actions aria-label={`Block ${index + 1} actions`}
      onPointerDown={event => { handle.onPointerDown?.(event); event.preventDefault(); }}
      onClick={() => { if (!recentlyDragged()) setOpen(value => !value); }}><GripVertical className="size-4" /></Button>
  </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      {!text ? <DropdownMenuItem onSelect={configure}><Settings2 className="mr-2 size-4" />Configure widget</DropdownMenuItem> : null}
      <DropdownMenuItem disabled={index === 0} onSelect={() => move(-1)}><ArrowUp className="mr-2 size-4" />Move up</DropdownMenuItem>
      <DropdownMenuItem disabled={index === count - 1} onSelect={() => move(1)}><ArrowDown className="mr-2 size-4" />Move down</DropdownMenuItem>
      <DropdownMenuItem onSelect={duplicate}><Copy className="mr-2 size-4" />Duplicate block</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={remove}><Trash2 className="mr-2 size-4" />Delete block</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}

function TextBlockInput({ widget, index, onChange, onSlash, onRemoveEmpty }: {
  widget: SavedWidget; index: number; onChange: (content: string) => void; onSlash: () => void; onRemoveEmpty: () => void;
}) {
  const empty = !(widget.content ?? "");
  function onKeyDown(event: React.KeyboardEvent) {
    if (!empty) return;
    if (event.key === "/") { event.preventDefault(); onSlash(); }
    else if (event.key === "Backspace") { event.preventDefault(); onRemoveEmpty(); }
  }
  return widget.renderType === "heading"
    ? <Input data-block-input aria-label={`Heading ${index + 1}`} placeholder="Section heading — type / for blocks" maxLength={200} value={widget.content ?? ""} onKeyDown={onKeyDown} onChange={e => onChange(e.target.value)} className="border-transparent bg-transparent px-2 text-xl md:text-xl font-semibold shadow-none hover:border-input focus-visible:border-input" />
    : <Textarea data-block-input aria-label={`Text ${index + 1}`} placeholder="Add context for the people reading this dashboard, or type / for blocks…" maxLength={5000} value={widget.content ?? ""} onKeyDown={onKeyDown} onChange={e => onChange(e.target.value)} className="min-h-16 resize-y border-transparent bg-transparent px-2 leading-relaxed shadow-none hover:border-input" />;
}

const METRIC_AREAS: [string, string][] = [
  ["sales", "Sales"], ["sale_items", "Sale items"], ["product", "Products"], ["payments", "Payments"],
  ["deleted_sales", "Deleted sales"], ["reservations", "Reservations"], ["labour", "Labour"], ["inventory", "Purchases and stock"],
];

function metricArea(id: string) {
  const prefix = id.split(".")[0];
  return METRIC_AREAS.find(([key]) => key === prefix)?.[1] ?? prefix.replaceAll("_", " ");
}

export function newMetricWidget(metric: DashboardMetric, range: MetricQuery["range"]): Omit<SavedWidget, "id"> {
  const renderType = metric.renderTypes.includes("time-series") ? "time-series" : metric.renderTypes[0] ?? "table";
  const grains = metric.grains as MetricQuery["grain"][];
  const grain = renderType === "ranked-list" && grains.includes("TOTAL") ? "TOTAL" : grains.includes("DAY") ? "DAY" : grains[0] ?? "DAY";
  return { renderType, queries: [{ metric: metric.id, range, grain, dimensions: [], comparison: null }], layout: { w: 6, h: 2 } };
}

export function DashboardBlockPicker({ open, onOpenChange, templates, queries, add, error, retry, metrics, defaultRange }: {
  metrics?: MetricIndex; defaultRange: MetricQuery["range"]; open: boolean; onOpenChange: (open: boolean) => void; templates: DashboardTemplate[]; queries: SavedQuerySummary[];
  add: (widget: Omit<SavedWidget, "id">) => string; error?: string; retry: () => void;
}) {
  const focusAdded = useRef<{ id: string; text: boolean } | null>(null);
  function choose(widget: Omit<SavedWidget, "id">) {
    focusAdded.current = { id: add(widget), text: widget.renderType === "heading" || widget.renderType === "text" };
  }
  const choices = new Map<string, SavedWidget>();
  for (const template of templates) for (const widget of template.widgets) choices.set(JSON.stringify([widget.renderType, widget.queries.map(q => q.metric)]), widget);
  const areas = new Map<string, DashboardMetric[]>();
  for (const metric of metrics?.values() ?? []) areas.set(metricArea(metric.id), [...(areas.get(metricArea(metric.id)) ?? []), metric]);
  const areaOrder = [...areas.keys()].sort((a, b) => {
    const rank = (area: string) => { const i = METRIC_AREAS.findIndex(([, label]) => label === area); return i < 0 ? METRIC_AREAS.length : i; };
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent onCloseAutoFocus={event => {
    const added = focusAdded.current;
    focusAdded.current = null;
    if (!added) return;
    const target = document.querySelector<HTMLElement>(`[data-block-id="${escapeSelector(added.id)}"] ${added.text ? "[data-block-input]" : "[data-block-actions]"}`);
    if (target) { event.preventDefault(); target.focus(); }
  }} className="gap-3 p-0 sm:max-w-lg"><DialogHeader className="px-5 pt-5"><DialogTitle>Add a block</DialogTitle><DialogDescription>Build a useful reading order with context and reports.</DialogDescription></DialogHeader>
    <Command><CommandInput placeholder="Search headings, notes, sales, labour…" aria-label="Search blocks" /><CommandList className="max-h-96">
      <CommandEmpty>No matching blocks. Try “sales” or “text”.</CommandEmpty>
      <CommandGroup heading="Page content">
        <CommandItem onSelect={() => choose({renderType: "heading", content: "", queries: [], layout: {w:12,h:1}})}><Heading2 />Heading</CommandItem>
        <CommandItem onSelect={() => choose({renderType: "text", content: "", queries: [], layout: {w:12,h:1}})}><Type />Text · notes and context</CommandItem>
      </CommandGroup>
      <CommandGroup heading="Suggested reports">{[...choices].map(([key,w]) => <CommandItem key={key} value={`${blockLabel(w, metrics)} ${w.renderType}`} onSelect={() => choose({...structuredClone(w), layout: {w:6,h:2}})}><ChartNoAxesCombined /><span>{blockLabel(w, metrics)}<span className="ml-2 text-xs text-muted-foreground">{w.renderType === "table" ? "Table" : "Trend"}</span></span></CommandItem>)}</CommandGroup>
      {areaOrder.map(area => <CommandGroup key={area} heading={`${area} metrics`}>{areas.get(area)!.map(metric => {
        const locked = metric.deniedResource !== null;
        return <CommandItem key={metric.id} disabled={locked} value={`${metric.name} ${area} ${metric.id}`} onSelect={() => choose(newMetricWidget(metric, defaultRange))}>
          {locked ? <Lock /> : <ChartNoAxesCombined />}
          <span className="min-w-0"><span className="block">{metric.name}{locked ? <span className="ml-2 text-xs text-muted-foreground">No access</span> : null}</span><span className="block truncate text-xs text-muted-foreground">{metric.definition}</span></span>
        </CommandItem>;
      })}</CommandGroup>)}
      {queries.length ? <CommandGroup heading="Saved reports">{queries.map(q => <CommandItem key={q.id} value={`saved ${q.title}`} onSelect={() => choose({renderType:"query",queries:[],savedQueryId:q.id,layout:{w:12,h:2}})}>{q.title}</CommandItem>)}</CommandGroup> : null}
    </CommandList></Command>
    {error ? <div role="alert" className="px-5 pb-4 text-sm">{error}<Button variant="link" onClick={retry}>Retry</Button></div> : null}
  </DialogContent></Dialog>;
}

function escapeSelector(value: string) {
  return typeof window !== "undefined" && window.CSS?.escape ? window.CSS.escape(value) : value.replaceAll(/["\\]/g, "\\$&");
}
