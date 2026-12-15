"use client";

import { ConnectorRunHistory } from "@/components/connectors/run-history";
import { completenessFrom, DataCompletenessSection } from "@/components/connectors/data-completeness-section";
import { SourceHealthRow } from "@/components/connectors/source-health-row";
import { useInvestigationUrl } from "@/lib/use-investigation-url";

import { invalidateBusinessReads } from "@/lib/query/invalidation";

import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Timer, Wrench } from "lucide-react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import { isApiError, type ConnectorStatus } from "@/lib/api";
import { useToast } from "@/components/feedback/toast";
import { useShellStatus } from "@/components/app-shell/shell-status";
import { PageHeader } from "@/components/layout/page-header";
import { connectorDisplayName, groupConnectors, sourceIdentity } from "@/lib/sources";
import { InlineError } from "@/components/states/inline-error";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { LightspeedReceiptImport } from "@/components/connectors/lightspeed-receipt-import";
import { OpenTableSyncDialog } from "@/components/connectors/opentable-sync-dialog";
import { StatCard } from "@/components/data-display/stat-card";
import { PipelineMap } from "@/components/pipeline/pipeline-map";
import { DependenciesSection } from "@/components/platform-map/dependencies-section";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/states/empty-state";
import { QueryRegion } from "@/components/states/query-region";

export default function DataHealthPage() {
  const queryApi = useApi();
  const api = useApi();
  const queryClient = useQueryClient();
  const runMutation = useMutation({ mutationFn: api.runConnector });
  const invoiceRetry = useMutation({ mutationFn: api.retryInvoiceFiles });
  const uploadMutation = useMutation({ mutationFn: ({ connectorName, file }: { connectorName: string; file: File }) => api.uploadConnectorCsv(connectorName, file) });
  const connectors = useQuery({ queryKey: ["listConnectorStatuses"], queryFn: ({ signal }) => queryApi.listConnectorStatuses({ signal }) });
  const panel = useInvestigationUrl();
  const completeness = useQuery({
    queryKey: ["getDataCompleteness", completenessFrom("14")],
    queryFn: ({ signal }) => queryApi.getDataCompleteness({ from: completenessFrom("14") }, { signal }),
    retry: false,
  });
  const summary = useQuery({ queryKey: ["getDashboardSummary"], queryFn: ({ signal }) => queryApi.getDashboardSummary({ signal }) });
  const [running, setRunning] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadTarget, setUploadTarget] = useState<string | null>(null);
  const { toast } = useToast();
  const shell = useShellStatus();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const reloadConnectors = connectors.refetch;
  const refreshShell = shell.refresh;
  const onOpenTableSynced = useCallback(() => {
    void reloadConnectors();
    refreshShell();
  }, [reloadConnectors, refreshShell]);

  const anyRunning = connectors.data?.some((c) => c.status === "running") ?? false;
  const refreshConnectors = connectors.refetch;
  const startedHere = useRef(new Set<string>());
  useEffect(() => {
    if (!anyRunning) return;
    const id = setInterval(() => void refreshConnectors(), RUN_POLL_MS);
    return () => clearInterval(id);
  }, [anyRunning, refreshConnectors]);
  useEffect(() => {
    for (const c of connectors.data ?? []) {
      if (c.status === "running" || !startedHere.current.has(c.connectorName)) continue;
      startedHere.current.delete(c.connectorName);
      void invalidateBusinessReads(queryClient);
      refreshShell();
      toast(runOutcomeToast(c));
    }
  }, [connectors.data, refreshShell, toast, queryClient]);

  async function run(source: string) {
    setRunning(source);
    try {
      const result = await runMutation.mutateAsync(source);
      if (result.status === "running") {
        startedHere.current.add(result.connectorName);
        toast({
          title: `${sourceIdentity(source).label} is running`,
          description: "This can take a few minutes. We'll let you know when it finishes.",
          tone: "info",
        });
        await invalidateBusinessReads(queryClient);
      } else {
        await invalidateBusinessReads(queryClient);
        shell.refresh();
        toast(runOutcomeToast(result));
      }
    } catch (e) {
      toast({
        title: `Couldn't run ${sourceIdentity(source).label}`,
        description: isApiError(e) ? e.message : "Something went wrong starting the connector. Try again in a minute.",
        tone: "error",
      });
    } finally {
      setRunning(null);
    }
  }

  async function uploadCsv(connectorName: string, file: File) {
    setUploading(connectorName);
    try {
      await uploadMutation.mutateAsync({ connectorName, file });
      toast({
        title: `${connectorDisplayName("OPENTABLE", connectorName)} imported`,
        description: file.name,
        tone: "success",
      });
      await invalidateBusinessReads(queryClient);
      shell.refresh();
    } catch (e) {
      toast({
        title: "Couldn't import that CSV",
        description: isApiError(e) ? e.message : "Check the file matches this export and try again.",
        tone: "error",
      });
    } finally {
      setUploading(null);
    }
  }

  async function retryInvoiceFiles() {
    try {
      await invoiceRetry.mutateAsync();
      await invalidateBusinessReads(queryClient);
      shell.refresh();
      toast({ title: "Invoice files checked", description: "Review the updated statuses and invoice flags; unresolved files remain held.", tone: "info" });
    } catch (e) {
      toast({ title: "Couldn't retry invoice files", description: isApiError(e) ? e.message : "Check the connection and try again.", tone: "error" });
    }
  }

  const syncDialog = (
    <OpenTableSyncDialog open={syncOpen} onOpenChange={setSyncOpen} onSynced={onOpenTableSynced} />
  );

  const groups = groupConnectors(connectors.data ?? []);
  const freshnessBySource = new Map((completeness.data?.sources ?? []).map((f) => [f.source.toUpperCase(), f]));
  const view = VIEWS.find((v) => v === panel.params.get("view")) ?? "days";
  const failing = groups.filter((group) => group.status === "failed" || group.status === "partial").length;

  return (
    <QueryRegion query={connectors} subject="connector status">
      {!connectors.data?.length ? <EmptyState title="No connector data" description="Run status will appear here once ingestion starts." /> : <>
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Data health"
          status={
            failing > 0 ? (
              <Badge variant="failed">
                {failing} {failing === 1 ? "source needs" : "sources need"} attention
              </Badge>
            ) : (
              <Badge variant="neutral">No import errors reported</Badge>
            )
          }
          description="Whether each source is sending data, and what to do when one stops."
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            const target = uploadTarget;
            if (file && target) uploadCsv(target, file);
            setUploadTarget(null);
            e.target.value = "";
          }}
        />

        <Section title="Sources" description="One line per source: is data arriving, and what to do next." card>
          <ul className="flex flex-col divide-y divide-ink/8" aria-label="Sources">
            {groups.map((group) => {
              const anyRunning = group.connectors.some((c) => c.status === "running");
              return (
                <SourceHealthRow
                  key={group.source}
                  group={group}
                  freshness={freshnessBySource.get(group.source.toUpperCase()) ?? null}
                  running={running === group.source || anyRunning}
                  busy={running !== null || anyRunning}
                  uploading={group.connectors.some((c) => uploading === c.connectorName)}
                  onRun={() => run(group.source)}
                  onUpload={(connectorName) => {
                    setUploadTarget(connectorName);
                    fileInputRef.current?.click();
                  }}
                  onSync={group.syncable ? () => setSyncOpen(true) : undefined}
                  onRetryInvoices={group.source.toUpperCase() === "CTB" ? () => void retryInvoiceFiles() : undefined}
                  retryingInvoices={invoiceRetry.isPending}
                />
              );
            })}
          </ul>
        </Section>

        <section className="grid gap-4 sm:grid-cols-3" aria-label="Ingestion summary">
          {summary.isPending ? (
            <Skeleton className="h-28 w-full rounded-xl sm:col-span-3" />
          ) : summary.error ? (
            <div className="sm:col-span-3"><InlineError>Couldn&apos;t load the ingestion summary. Refresh the page to try again.</InlineError></div>
          ) : (
            <>
              <StatCard
                label="Scheduled runs that worked"
                value={
                  summary.data?.ingestionCompleteness == null
                    ? "—"
                    : `${summary.data.ingestionCompleteness}%`
                }
                hint="Share of scheduled connector runs that succeed"
                icon={Activity}
              />
              <StatCard
                label="Time to spot a failure"
                value={summary.data?.timeToDetectFailure ?? "—"}
                hint="How quickly a failed run shows up here"
                icon={Timer}
              />
              <StatCard
                label="Figures decided by hand"
                value={summary.data?.overrideUsage ? String(summary.data.overrideUsage.count) : "—"}
                hint={summary.data?.overrideUsage?.period ?? "Manual decisions in Reconciliation"}
                icon={Wrench}
              />
            </>
          )}
        </section>

        <Tabs value={view} onValueChange={(value) => panel.update({ view: value === "days" ? null : value })}>
          <TabsList aria-label="Data health detail" className="h-auto max-w-full flex-wrap">
            <TabsTrigger value="days">Day by day</TabsTrigger>
            <TabsTrigger value="runs">Run history</TabsTrigger>
            <TabsTrigger value="flow">How data flows</TabsTrigger>
            <TabsTrigger value="import">Import a Lightspeed CSV</TabsTrigger>
          </TabsList>
          <TabsContent value="days"><DataCompletenessSection /></TabsContent>
          <TabsContent value="runs"><ConnectorRunHistory /></TabsContent>
          <TabsContent value="flow" className="flex flex-col gap-8">
            <Section
              title="How data flows"
              description="Each source lands as received, is matched into one record, then becomes the figures your screens show. Select a step to open it."
              card
            >
              <PipelineMap connectors={connectors.data ?? []} />
            </Section>
            <DependenciesSection />
          </TabsContent>
          <TabsContent value="import"><LightspeedReceiptImport /></TabsContent>
        </Tabs>
      </div>
      {syncDialog}
      </>}
    </QueryRegion>
  );
}

const VIEWS = ["days", "runs", "flow", "import"] as const;

const RUN_POLL_MS = 3000;

function runOutcomeToast(c: ConnectorStatus) {
  const label = sourceIdentity(c.source).label;
  return c.status === "failed"
    ? { title: `${label} run failed`, description: "See its row on Data health for what went wrong.", tone: "error" as const }
    : {
        title: `${label} ran`,
        description: c.status === "no_new_data" ? "No new data since the last run." : "New data is in.",
        tone: "success" as const,
      };
}
