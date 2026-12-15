import type { QueryClient } from "@tanstack/react-query";
import type { Api, DashboardDocument, SaveDashboardInput } from "@/lib/api/types";

export function dashboardWrites(api: Pick<Api, "saveDashboard" | "updateDashboard" | "restoreDashboardRevision" | "createDashboardFromTemplate" | "toggleDashboardPin" | "deleteDashboard">, cache: QueryClient) {
  async function cancelReads(id: string) {
    await Promise.all([
      ["listDashboards"], ["getDashboard", id], ["renderDashboard", id], ["listDashboardRevisions", id],
    ].map(queryKey => cache.cancelQueries({ queryKey })));
  }

  async function changed(document: DashboardDocument) {
    await cancelReads(document.id);
    cache.setQueryData(["getDashboard", document.id], document);
    void cache.invalidateQueries({ queryKey: ["listDashboards"] });
    void cache.invalidateQueries({ queryKey: ["renderDashboard", document.id] });

    void cache.invalidateQueries({ queryKey: ["listDashboardRevisions", document.id] });
    return document;
  }

  return {
    save: async (input: SaveDashboardInput, id?: string | null, options?: { autosave?: boolean }) =>
      changed(await (id ? api.updateDashboard(id, input, ...(options ? [options] : [])) : api.saveDashboard(input))),
    restore: async (id: string, revision: number) => changed(await api.restoreDashboardRevision(id, revision)),
    createFromTemplate: async (id: string) => changed(await api.createDashboardFromTemplate(id)),
    togglePin: async (id: string) => changed(await api.toggleDashboardPin(id)),
    remove: async (id: string) => {
      await api.deleteDashboard(id);
      await cancelReads(id);
      for (const name of ["getDashboard", "renderDashboard", "listDashboardRevisions"]) {
        cache.removeQueries({ queryKey: [name, id] });
      }
      void cache.invalidateQueries({ queryKey: ["listDashboards"] });
    },
  };
}
