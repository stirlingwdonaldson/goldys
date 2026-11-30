"use client";

import { dashboardWrites } from "./dashboard-writes";
import { useState, useEffect } from "react";
import { Plus } from "lucide-react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import { DashboardCard } from "@/components/dashboards/dashboard-card";
import { DashboardEditor } from "@/components/dashboards/dashboard-editor";
import type { Api, SavedDashboardSummary } from "@/lib/api/types";
import { PageHeader } from "@/components/layout/page-header";

/** Pinned dashboards first, then most recently updated. */
function sortDashboards(list: SavedDashboardSummary[]): SavedDashboardSummary[] {
  return [...list].sort((a, b) => {
    const aPinned = a.pinned === true;
    const bPinned = b.pinned === true;
    if (aPinned !== bPinned) return aPinned ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

/**
 * The dashboards library: pinned-first cards with a pin toggle, a "New from template" flow, and
 * the editor once a dashboard is opened. Takes an explicit `api` so tests can inject a stub; the
 * page passes the demo/live singleton.
 */
export function DashboardsPageView({ api }: { api: Api }) {
  const queryClient = useQueryClient();
  const writes = dashboardWrites(api, queryClient);
  const [actionError, setActionError] = useState<string | null>(null);
  const list = useQuery({ queryKey: ["listDashboards"], queryFn: ({ signal }) => api.listDashboards({ signal }) });
  const templates = useQuery({ queryKey: ["listDashboardTemplates"], queryFn: ({ signal }) => api.listDashboardTemplates({ signal }) });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => { setSelectedId(new URL(window.location.href).searchParams.get("dashboard")); }, []);
  function openDashboard(id: string | null) {
    setSelectedId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("dashboard", id); else url.searchParams.delete("dashboard");
    url.searchParams.delete("block");
    window.history.replaceState(window.history.state, "", url);
  }
  const blank = useMutation({ mutationFn: () => writes.save({title:"Untitled dashboard",description:null,layout:"grid",visibility:"PRIVATE",filters:{dateRange:null,comparison:null,dimensions:[]},widgets:[]}), onSuccess: d => openDashboard(d.id), onError: e => setActionError(e.message) });
  const newButton = <Button variant="brand" disabled={blank.isPending} onClick={() => blank.mutate()}><Plus className="size-4" />{blank.isPending ? "Creating…" : "New dashboard"}</Button>;
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);

  const pin = useMutation({
    mutationFn: writes.togglePin,
    onError: error => setActionError(error.message),
  });
  const create = useMutation({
    mutationFn: writes.createFromTemplate,
    onSuccess: created => {
      setTemplatesOpen(false);
      openDashboard(created.id);
    },
    onError: error => setActionError(error.message),
    onSettled: () => setCreating(null),
  });
  function togglePin(id: string) {
    if (pin.isPending) return;
    setActionError(null);
    pin.mutate(id);
  }
  function createFromTemplate(templateId: string) {
    if (create.isPending) return;
    setActionError(null);
    setCreating(templateId);
    create.mutate(templateId);
  }

  const templateDialog = (
    <Dialog open={templatesOpen} onOpenChange={setTemplatesOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New from template</DialogTitle>
          <DialogDescription>Pick a starting point. A private copy is created for you.</DialogDescription>
        </DialogHeader>
        {actionError ? <p role="alert">{actionError}</p> : null}
        {templates.isPending ? (
          <LoadingState rows={2} />
        ) : templates.error ? (
          <ErrorState
            title="Couldn't load templates"
            message={templates.error.message}
            onRetry={templates.refetch}
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {(templates.data ?? []).map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  disabled={creating !== null}
                  onClick={() => createFromTemplate(t.id)}
                  className="flex w-full flex-col gap-1 rounded-md border p-3 text-left hover:bg-muted disabled:opacity-50"
                >
                  <span className="text-sm font-medium">{t.name}</span>
                  <span className="text-xs text-muted-foreground">{t.description}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );

  if (list.isPending) return <LoadingState rows={3} />;
  if (list.isLoadingError) {
    if (list.error.code === "NOT_PERMITTED") return <PermissionDenied subject="saved dashboards" />;
    return (
      <ErrorState
        title="Couldn't load dashboards"
        message={list.error.message}
        correlationId={list.error.correlationId}
        onRetry={list.refetch}
      />
    );
  }

  if (selectedId) {
    return (
      <DashboardEditor
        api={api}
        dashboardId={selectedId}
        onClose={() => openDashboard(null)}
        onDeleted={() => openDashboard(null)}
      />
    );
  }

  if (!list.data || list.data.length === 0) {
    return (
      <>
        {actionError ? <p role="alert">{actionError}</p> : null}
        <EmptyState
          title="No saved dashboards"
          description="Create a page of reports and notes, or start from a template."
          action={<div className="flex flex-wrap gap-2">{newButton}
            <Button variant="outline" onClick={() => setTemplatesOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New from template
            </Button></div>
          }
        />
        {templateDialog}
      </>
    );
  }

  const sorted = sortDashboards(list.data);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Custom dashboards"
        description="Saved reporting views, rendered live."
        actions={
          <>{newButton}
            <Button variant="outline" onClick={() => setTemplatesOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New from template
        </Button>
          </>
        }
      />

      {actionError ? <p role="alert">{actionError}</p> : null}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {sorted.map((d) => (
          <DashboardCard
            key={d.id}
            dashboard={d}
            onOpen={() => openDashboard(d.id)}
            onTogglePin={() => togglePin(d.id)}
          />
        ))}
      </div>

      {templateDialog}
    </div>
  );
}
