"use client";

import { DashboardBlocks, DashboardBlockPicker, isTextBlock } from "./dashboard-blocks";
import { useUndoHistory } from "./use-undo-history";
import { arrayMove } from "@dnd-kit/sortable";
import { DashboardChoice, DashboardWidgetSettings } from "./dashboard-widget-settings";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dashboardWrites } from "./dashboard-writes";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  History,
  Redo2,
  Undo2,
  Settings2,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import type {
  Api,
  DashboardDocument,
  MetricQuery,
  DashboardFilters,
  SavedWidget,
  SaveDashboardInput,
  Visibility,
} from "@/lib/api/types";

const COMPARISON_OPTIONS: { value: string; label: string }[] = [
  { value: "PREVIOUS_DAY", label: "Previous day" },
  { value: "PREVIOUS_WEEK", label: "Previous week" },
  { value: "SAME_WEEKDAY_LAST_WEEK", label: "Same weekday last week" },
  { value: "SAME_PERIOD_LAST_YEAR", label: "Same period last year" },
  { value: "ROLLING_4_WEEKS", label: "Rolling 4 weeks" },
  { value: "ROLLING_12_WEEKS", label: "Rolling 12 weeks" },
];

const DIMENSION_OPTIONS: { value: string; label: string }[] = [
  { value: "SERVICE_PERIOD", label: "Service period" },
  { value: "DEPARTMENT", label: "Department" },
  { value: "PRODUCT", label: "Product" },
];

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: "PRIVATE", label: "Private" },
  { value: "SHARED", label: "Shared" },
  { value: "ORG_WIDE", label: "Org-wide" },
];

const NO_COMPARISON = "__none__";

let widgetIdCounter = 0;

function freshWidgetId(): string {
  widgetIdCounter += 1;
  return `w-${Date.now().toString(36)}-${widgetIdCounter}`;
}

interface DashboardEditorProps {
  api: Api;
  dashboardId: string;

  onClose?: () => void;

  onDeleted?: () => void;
  autosaveDelayMs?: number | null;
}

function editableFields(d: DashboardDocument) {
  return { title: d.title, description: d.description ?? "", visibility: d.visibility,
    fromDate: d.filters.dateRange?.from ?? "", toDate: d.filters.dateRange?.to ?? "", calendar: d.filters.dateRange?.calendar ?? "CALENDAR",
    comparison: d.filters.comparison ?? NO_COMPARISON, dimensions: d.filters.dimensions, widgets: d.widgets };
}

function useDirtyDashboardGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const retainedUrl = new URL(window.location.href);
    const retainedState = window.history.state;
    const historyNavigation = (event: PopStateEvent) => {
      const next = new URL(window.location.href);
      if (next.pathname === retainedUrl.pathname && next.searchParams.get("dashboard") === retainedUrl.searchParams.get("dashboard")) return;
      if (!window.confirm("Discard unsaved dashboard changes?")) {
        event.stopImmediatePropagation();
        window.history.pushState(retainedState, "", retainedUrl);
      }
    };
    const navigate = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (!window.confirm("Discard unsaved dashboard changes?")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("popstate", historyNavigation, true);
    document.addEventListener("click", navigate, true);
    return () => { window.removeEventListener("beforeunload", unload); window.removeEventListener("popstate", historyNavigation, true); document.removeEventListener("click", navigate, true); };
  }, [dirty]);
}

function localIsoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function lastSevenDays(): MetricQuery["range"] {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 6);
  return { from: localIsoDate(start), to: localIsoDate(today), calendar: "CALENDAR" };
}

type EditableFields = ReturnType<typeof editableFields>;

export function DashboardEditor({ api, dashboardId, onClose, onDeleted, autosaveDelayMs = 1500 }: DashboardEditorProps) {
  const [editing, setEditing] = useState(true);
  const [insertion, setInsertion] = useState<{ at: number; replaceId?: string } | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const [deletedBlock, setDeletedBlock] = useState<{widget: SavedWidget; index: number} | null>(null);
  const templates = useQuery({ queryKey: ["listDashboardTemplates"], queryFn: ({ signal }) => api.listDashboardTemplates({ signal }) });
  const metricCatalog = useQuery({ queryKey: ["listDashboardMetrics"], queryFn: ({ signal }) => api.listDashboardMetrics({ signal }) });
  const metrics = useMemo(() => new Map((metricCatalog.data ?? []).map(m => [m.id, m])), [metricCatalog.data]);
  const [doc, setDoc] = useState<DashboardDocument | null>(null);
  const queryClient = useQueryClient();
  const writes = dashboardWrites(api, queryClient);
  const update = useMutation({ mutationFn: ({ input, autosave }: { input: SaveDashboardInput; autosave?: boolean }) => writes.save(input, dashboardId, autosave ? { autosave } : undefined) });
  const failedEdits = useRef<string | null>(null);
  const remove = useMutation({ mutationFn: () => writes.remove(dashboardId) });
  const restoreRevision = useMutation({ mutationFn: (revision: number) => writes.restore(dashboardId, revision) });
  const detail = useQuery({ queryKey: ["getDashboard", dashboardId], queryFn: ({ signal }) => api.getDashboard(dashboardId, { signal }) });
  const preview = useQuery({ queryKey: ["renderDashboard", dashboardId], queryFn: ({ signal }) => api.renderDashboard(dashboardId, { signal }) });
  const queryList = useQuery({ queryKey: ["listSavedQueries"], queryFn: ({ signal }) => api.listSavedQueries({ signal }) });
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const history = useQuery({ queryKey: ["listDashboardRevisions", dashboardId], queryFn: ({ signal }) => api.listDashboardRevisions(dashboardId, { signal }), enabled: revisionsOpen });
  const baseline = useRef("");
  const loadedId = useRef<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("PRIVATE");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [calendar, setCalendar] = useState<"TRADING" | "CALENDAR">("CALENDAR");
  const [comparison, setComparison] = useState<string>(NO_COMPARISON);
  const [dimensions, setDimensions] = useState<string[]>([]);
  const [widgets, setWidgets] = useState<SavedWidget[]>([]);

  const rendered = preview.isFetching ? null : preview.data ?? null;
  const previewLoading = preview.isFetching;
  const savedQueries = queryList.data ?? [];
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const revisions = history.data ?? null;

  function applyFields(fields: EditableFields) {
    setTitle(fields.title);
    setDescription(fields.description);
    setVisibility(fields.visibility);
    setFromDate(fields.fromDate);
    setToDate(fields.toDate);
    setCalendar(fields.calendar);
    setComparison(fields.comparison);
    setDimensions(fields.dimensions);
    setWidgets(fields.widgets);
  }

  function applyDocument(d: DashboardDocument) {
    const fields = editableFields(d);
    setDeletedBlock(null);
    setDoc(d);
    if (d.canEdit === false) setEditing(false);
    applyFields(fields);
    baseline.current = JSON.stringify(fields);
    return fields;
  }

  const loadDocument = useRef((d: DashboardDocument) => { undoHistory.reset(applyDocument(d)); });
  loadDocument.current = d => { undoHistory.reset(applyDocument(d)); };
  useEffect(() => {
    if (detail.data && loadedId.current !== dashboardId) {
      loadedId.current = dashboardId;
      loadDocument.current(detail.data);
    }
  }, [detail.data, dashboardId]);

  const fields: EditableFields = { title, description, visibility, fromDate, toDate, calendar, comparison, dimensions, widgets };
  const edits = JSON.stringify(fields);
  const undoHistory = useUndoHistory(fields, applyFields);
  const latestEdits = useRef(edits);
  latestEdits.current = edits;
  const dirty = baseline.current !== "" && edits !== baseline.current;
  useDirtyDashboardGuard(dirty);

  const panelPushed = useRef(false);
  const panelTrigger = useRef<HTMLElement | null>(null);
  function openPanel(value: string | null) {
    if (value === null && panelPushed.current) { panelPushed.current = false; window.history.back(); return; }
    if (value && panel === null) panelTrigger.current = document.activeElement as HTMLElement;
    setPanel(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("block", value); else url.searchParams.delete("block");
    if (value && panel === null) { panelPushed.current = true; window.history.pushState(window.history.state, "", url); }
    else window.history.replaceState(window.history.state, "", url);
  }
  useEffect(() => {
    const sync = () => setPanel(new URL(window.location.href).searchParams.get("block"));
    sync(); window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function patchWidget(id: string, patch: Partial<SavedWidget>) {
    setWidgets(ws => ws.map(w => w.id === id ? {...w, ...patch} : w));
  }
  function addBlock(widget: Omit<SavedWidget, "id">) {
    const id = freshWidgetId();
    const target = insertion ?? { at: widgets.length };
    setWidgets(ws => {
      const replaced = target.replaceId ? ws.find(w => w.id === target.replaceId && isTextBlock(w) && !w.content) : undefined;
      const rest = replaced ? ws.filter(w => w !== replaced) : ws;
      const at = Math.min(replaced ? ws.indexOf(replaced) : target.at, rest.length);
      return [...rest.slice(0, at), {...widget, id}, ...rest.slice(at)];
    });
    setInsertion(null);
    return id;
  }
  function reorderWidget(id: string, overId: string) {
    setWidgets(ws => {
      const from = ws.findIndex(w => w.id === id);
      const to = ws.findIndex(w => w.id === overId);
      return from < 0 || to < 0 ? ws : arrayMove(ws, from, to);
    });
  }
  const invalid = !title.trim() || Boolean(fromDate) !== Boolean(toDate) || Boolean(fromDate && toDate && fromDate > toDate) || widgets.length > 100;
  const selectedWidget = widgets.find(w => w.id === panel);

  function buildFilters(): DashboardFilters {
    return {
      dateRange:
        fromDate && toDate ? { from: fromDate, to: toDate, calendar } : null,
      comparison: comparison === NO_COMPARISON ? null : comparison,
      dimensions,
    };
  }

  async function save(options: { autosave?: boolean } = {}) {
    if (saving || invalid || doc?.canEdit === false) return false;
    const submitted = latestEdits.current;
    setSaving(true);
    setSaveError(null);
    setSavedAt(null);
    try {
      const updated = await update.mutateAsync({ input: {
        title,
        description: description || null,
        layout: "grid",
        filters: buildFilters(),
        visibility,
        widgets,
      }, autosave: options.autosave });
      if (latestEdits.current === submitted) applyDocument(updated);
      else { setDoc(updated); baseline.current = submitted; }
      setSavedAt(new Date().toISOString());
      failedEdits.current = null;
      return true;
    } catch (e) {
      failedEdits.current = submitted;
      setSaveError(e instanceof Error ? e.message : "Couldn't save the dashboard.");
      return false;
    } finally {
      setSaving(false);
    }
  }
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (autosaveDelayMs === null || !editing || !dirty || invalid || saving || doc?.canEdit === false || failedEdits.current === edits) return;
    const timer = window.setTimeout(() => { void saveRef.current({ autosave: true }); }, autosaveDelayMs);
    return () => window.clearTimeout(timer);
  }, [autosaveDelayMs, editing, dirty, invalid, saving, doc?.canEdit, edits]);

  async function leave() {
    if (!onClose) return;
    if (dirty && !invalid && doc?.canEdit !== false) { if (await save()) onClose(); return; }
    if (!dirty || window.confirm("Discard unsaved dashboard changes?")) onClose();
  }

  async function deleteDashboard() {
    if (saving || !window.confirm("Delete this dashboard? This cannot be undone.")) return;
    setSaving(true);
    setSaveError(null);
    try { await remove.mutateAsync(); onDeleted?.(); }
    catch (error) { setSaveError(error instanceof Error ? error.message : "Couldn't delete the dashboard."); }
    finally { setSaving(false); }
  }

  function openRevisions() {
    setRevisionsOpen(!revisionsOpen);
  }

  async function restore(revision: number) {
    if (saving || doc?.canEdit === false || !window.confirm(dirty ? "Discard your unsaved changes and restore this revision?" : "Restore this revision?")) return;
    const submitted = latestEdits.current;
    setSaving(true);
    setSaveError(null);
    try {
      const restored = await restoreRevision.mutateAsync(revision);
      if (latestEdits.current === submitted) undoHistory.reset(applyDocument(restored));
      else { setDoc(restored); baseline.current = submitted; }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Couldn't restore that revision.");
    } finally {
      setSaving(false);
    }
  }

  function removeWidget(id: string) {
    const index = widgets.findIndex(w => w.id === id);
    if (index >= 0) setDeletedBlock({widget: widgets[index], index});
    setWidgets((ws) => ws.filter((w) => w.id !== id));
  }

  function duplicateWidget(id: string) {
    setWidgets((ws) => {
      const idx = ws.findIndex((w) => w.id === id);
      if (idx < 0) return ws;
      const src = ws[idx];
      const copy: SavedWidget = { ...structuredClone(src), id: freshWidgetId() };
      return [...ws.slice(0, idx + 1), copy, ...ws.slice(idx + 1)];
    });
  }

  function moveWidget(id: string, direction: -1 | 1) {
    setWidgets((ws) => {
      const idx = ws.findIndex((w) => w.id === id);
      const to = idx + direction;
      if (idx < 0 || to < 0 || to >= ws.length) return ws;
      const next = [...ws];
      [next[idx], next[to]] = [next[to], next[idx]];
      return next;
    });
  }

  if (detail.isPending) return <LoadingState rows={3} />;
  if (detail.isLoadingError) return <ErrorState title="Couldn't load dashboard" message={detail.error.message} onRetry={() => { void detail.refetch(); }} />;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6" onKeyDown={e => {
      const target = e.target as HTMLElement;
      const inField = Boolean(target.closest("input,textarea,[role=dialog],[role=combobox],[role=slider]"));
      const mod = e.metaKey || e.ctrlKey;
      if (!editing) return;
      if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); void save(); }
      else if (mod && !inField && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) { e.preventDefault(); undoHistory.redo(); }
      else if (mod && !inField && e.key.toLowerCase() === "z") { e.preventDefault(); undoHistory.undo(); }
      else if (e.key === "/" && !inField) { e.preventDefault(); setInsertion({ at: widgets.length }); }
    }}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-2">
          {onClose ? <Button variant="ghost" size="sm" onClick={() => { void leave(); }}><ArrowLeft className="size-4" />Library</Button> : null}
          <Tabs value={editing ? "edit" : "view"} onValueChange={value => setEditing(value === "edit")}><TabsList aria-label="Dashboard mode"><TabsTrigger value="edit" disabled={doc?.canEdit === false}>Edit</TabsTrigger><TabsTrigger value="view">View</TabsTrigger></TabsList></Tabs>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-xs text-muted-foreground">{saving ? "Saving…" : saveError && dirty ? "Not saved" : dirty ? "Unsaved changes" : savedAt ? "Saved." : "All changes saved"}</span>
          {editing ? <><Button aria-label="Undo" title="Undo (Ctrl+Z)" variant="ghost" size="icon" className="h-8 w-8" disabled={!undoHistory.canUndo} onClick={undoHistory.undo}><Undo2 className="size-4" /></Button><Button aria-label="Redo" title="Redo (Ctrl+Shift+Z)" variant="ghost" size="icon" className="h-8 w-8" disabled={!undoHistory.canRedo} onClick={undoHistory.redo}><Redo2 className="size-4" /></Button></> : null}
          <Button aria-label="Revisions" variant="ghost" size="sm" onClick={openRevisions}><History className="size-4" /><span className="hidden sm:inline">Revisions</span></Button>
          {editing ? <><Button aria-label="Settings" variant="ghost" size="sm" onClick={() => openPanel("settings")}><Settings2 className="size-4" /><span className="hidden sm:inline">Settings</span></Button><Button variant="outline" size="sm" title="Keep this point in revision history (Ctrl+S)" onClick={() => { void save(); }} disabled={saving || invalid}><Save className="size-4" />Save version</Button></> : null}
        </div>
      </div>
      {saveError ? <div role="alert" className="rounded-lg border border-destructive p-4 text-sm"><p>{saveError}</p><p className="mt-1 text-muted-foreground">Your edits are still here. Try saving again.</p><Button className="mt-3" variant="outline" size="sm" onClick={() => { void save(); }} disabled={saving || invalid}>Retry save</Button></div> : null}
      {preview.error ? <ErrorState title="Reports unavailable" message={preview.error.message} onRetry={() => { void preview.refetch(); }} /> : null}
      {history.error ? <ErrorState title="Revision history unavailable" message={history.error.message} onRetry={() => { void history.refetch(); }} /> : null}
      {doc?.canEdit === false ? <PermissionDenied subject="editing this dashboard" /> : null}
      <div className="space-y-2 py-4">
        {editing ? <><Label className="sr-only" htmlFor="dash-title">Title</Label><Input id="dash-title" maxLength={200} value={title} placeholder="Untitled dashboard" onChange={e => setTitle(e.target.value)} className="h-auto border-transparent px-2 py-2 text-2xl md:text-2xl font-semibold tracking-tight shadow-none hover:border-input" /><Label className="sr-only" htmlFor="dash-description">Description</Label><Textarea id="dash-description" maxLength={500} rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="What should someone know before reading this dashboard?" className="min-h-16 resize-y border-transparent px-2 text-sm text-muted-foreground shadow-none hover:border-input" /></> : <><h1 className="wrap-break-word text-2xl font-semibold tracking-tight">{title}</h1>{description ? <p className="max-w-prose whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-muted-foreground">{description}</p> : null}</>}
        {editing && invalid ? <p className="text-sm text-destructive">{!title.trim() ? "Give your dashboard a title before saving." : widgets.length > 100 ? "Use up to 100 blocks per dashboard." : "Choose both dates in order, or clear both."}</p> : null}
        <p className="px-2 text-xs text-muted-foreground">{fromDate && toDate ? `${fromDate} – ${toDate}` : "Each report uses its saved period"}{dirty && !editing ? " · Preview includes unsaved changes" : ""}</p>
      </div>
      {deletedBlock ? <div className="flex items-center gap-3 text-sm" role="status">Block deleted.<Button size="sm" variant="outline" onClick={() => { setWidgets(ws => { const next = [...ws]; next.splice(Math.min(deletedBlock.index, next.length), 0, deletedBlock.widget); return next; }); setDeletedBlock(null); }}>Undo delete</Button><Button size="sm" variant="ghost" onClick={() => setDeletedBlock(null)}>Dismiss</Button></div> : null}
      <DashboardBlocks metrics={metrics} widgets={widgets} rendered={rendered ?? []} editing={editing} loading={previewLoading} failed={Boolean(preview.error)} patch={patchWidget} move={moveWidget} reorder={reorderWidget} duplicate={duplicateWidget} remove={removeWidget} configure={openPanel} insert={(at, replaceId) => setInsertion({ at, replaceId })}
        staleMessage={invalid ? "Fix the issue above so this report can save and load." : autosaveDelayMs === null ? "Save changes to load this report." : "This report updates once your changes save."} stale={w => {
        if (isTextBlock(w)) return false;
        const saved = doc?.widgets.find(v => v.id === w.id);
        return !saved || JSON.stringify([saved.queries,saved.renderType,saved.savedQueryId,doc?.filters]) !== JSON.stringify([w.queries,w.renderType,w.savedQueryId,buildFilters()]);
      }} />
      <DashboardBlockPicker metrics={metrics} defaultRange={fromDate && toDate ? { from: fromDate, to: toDate, calendar } : lastSevenDays()} open={insertion !== null} onOpenChange={open => { if (!open) setInsertion(null); }} templates={templates.data ?? []} queries={savedQueries} add={addBlock} error={templates.error?.message ?? metricCatalog.error?.message ?? queryList.error?.message} retry={() => { void templates.refetch(); void metricCatalog.refetch(); void queryList.refetch(); }} />
      <Sheet open={panel !== null && doc?.canEdit !== false} onOpenChange={open => { if (!open) openPanel(null); }}><SheetContent onCloseAutoFocus={e => { e.preventDefault(); panelTrigger.current?.focus(); }} className="overflow-y-auto sm:max-w-lg"><SheetHeader><SheetTitle>{panel === "settings" ? "Dashboard settings" : "Configure widget"}</SheetTitle><SheetDescription>{autosaveDelayMs === null ? "Changes stay in your draft until you save." : "Changes save automatically."}</SheetDescription></SheetHeader><div className="mt-6 space-y-6">
      {panel === "settings" ? <>
          <DashboardChoice label="Visibility" value={visibility} options={VISIBILITY_OPTIONS}
            onChange={value => setVisibility(value as Visibility)} />

          <fieldset className="flex flex-col gap-2 rounded-md border p-3">
            <legend className="px-1 text-sm font-medium">Filters</legend>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dash-from">From</Label>
                <DatePicker id="dash-from" clearable value={fromDate} max={toDate || undefined} onChange={setFromDate} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="dash-to">To</Label>
                <DatePicker id="dash-to" clearable value={toDate} min={fromDate || undefined} onChange={setToDate} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dash-calendar">Calendar</Label>
              <Select value={calendar} onValueChange={(v) => setCalendar(v as "TRADING" | "CALENDAR")}>
                <SelectTrigger id="dash-calendar">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CALENDAR">Calendar days</SelectItem>
                  <SelectItem value="TRADING">Trading days</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dash-comparison">Comparison</Label>
              <Select value={comparison} onValueChange={setComparison}>
                <SelectTrigger id="dash-comparison">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_COMPARISON}>None</SelectItem>
                  {COMPARISON_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value} disabled>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Dashboard comparisons are not supported yet. Select None to save. Use Ask Goldy&apos;s to compare periods.</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Dimensions</Label>
              <div className="flex flex-wrap gap-4">
                {DIMENSION_OPTIONS.map((d) => {
                  const checked = dimensions.includes(d.value);
                  return (
                    <label key={d.value} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) =>
                          setDimensions((prev) =>
                            c === true ? [...prev, d.value] : prev.filter((x) => x !== d.value),
                          )
                        }
                      />
                      {d.label}
                    </label>
                  );
                })}
              </div>
            </div>
          </fieldset>

        <p className="text-xs text-muted-foreground">Sharing a dashboard does not grant access to its data. Shared visibility uses the dashboard’s existing role grants.</p>
        {onDeleted ? <Button variant="outline" onClick={deleteDashboard} disabled={saving}><Trash2 className="size-4" />Delete dashboard</Button> : null}
      </> : selectedWidget ? <DashboardWidgetSettings metrics={metrics} widget={selectedWidget} onChange={patch => patchWidget(selectedWidget.id,patch)} /> : <p>This block is no longer on the page.</p>}
      <Button className="w-full" onClick={() => openPanel(null)}>Done</Button></div></SheetContent></Sheet>
      {revisionsOpen ? (
        <section className="rounded-md border p-3">
          <h3 className="text-sm font-semibold">Revisions</h3>
          {revisions === null ? (
            <p className="mt-1 text-sm text-muted-foreground">Loading…</p>
          ) : revisions.length === 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">No revisions recorded.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {revisions.map((r) => (
                <li key={r.revision} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">Revision {r.revision}</span>
                    <span className="text-xs text-muted-foreground">
                      {r.createdBy} · {r.createdAt}
                    </span>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => restore(r.revision)} disabled={saving || doc?.canEdit === false}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Restore
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

    </div>
  );
}
