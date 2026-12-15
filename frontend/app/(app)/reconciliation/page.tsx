"use client";

import { invalidateBusinessReads } from "@/lib/query/invalidation";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { History, Search } from "lucide-react";
import { useApi } from "@/lib/demo-mode";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useToast } from "@/components/feedback/toast";
import { useShellStatus } from "@/components/app-shell/shell-status";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { ReconciliationDrillIn } from "@/components/reconciliation/drill-in";
import { filterExceptions, type StatusFilter } from "@/components/reconciliation/exceptions-list";
import { DecisionBand } from "@/components/reconciliation/decision-band";
import { InformationHint } from "@/components/data-display/information-hint";
import { ReconciliationAudit } from "@/components/reconciliation/reconciliation-audit";
import { TablePagination, usePageState } from "@/components/data-table/table-pagination";
import { useExceptionPages, ExceptionStatus, ExceptionResults } from "@/components/reconciliation/exception-page";
import type { ReconciliationException } from "@/lib/api";

export default function ReconciliationPage() {
  return (
    <Suspense fallback={<LoadingState rows={4} />}>
      <ReconciliationContent />
    </Suspense>
  );
}

function ReconciliationContent() {
  const api = useApi();
  const queryClient = useQueryClient();
  const saveDaily = useMutation({ mutationFn: api.saveOverride });
  const saveProduct = useMutation({ mutationFn: api.saveProductOverride });
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { toast } = useToast();
  const shell = useShellStatus();

  const { page, pageSize, tab, daily: dailyQuery, product: productQuery, current: currentQuery } = useExceptionPages(new URLSearchParams(params.toString()));
  const { page: auditPage, setPage: setAuditPage, pageSize: auditPageSize, setPageSize: setAuditPageSize } =
    usePageState("audit");
  const auditQuery = useQuery({ queryKey: ["listReconciliationAudit", auditPage, auditPageSize], queryFn: ({ signal }) => api.listReconciliationAudit(auditPage, auditPageSize, { signal }) });

  const statusParam = params.get("status");
  const status: StatusFilter = statusParam === "conflict" || statusParam === "missing" ? statusParam : "all";
  const query = params.get("q") ?? "";
  const recordId = params.get("record");
  const date = params.get("date");
  const product = params.get("product");
  const sheetOpen = Boolean(recordId || (date && product));

  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const pushedRecord = useRef(false);

  const setParams = useCallback(
    (patch: Record<string, string | null>, mode: "push" | "replace" = "replace") => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (mode === "push") router.push(url, { scroll: false });
      else router.replace(url, { scroll: false });
    },
    [params, pathname, router],
  );

  useEffect(() => {
    if (!currentQuery.data) return;
    const last = Math.max(0, Math.ceil(currentQuery.data.total / pageSize) - 1);
    if (page > last) setParams({ page: String(last) });
  }, [currentQuery.data, page, pageSize, setParams]);

  const openRecordOf = useCallback(
    (kind: "daily" | "product", ex: ReconciliationException) => {
      pushedRecord.current = true;
      const switching: Record<string, string | null> = kind === tab ? {} : { tab: kind === "daily" ? null : kind, page: null, status: null };
      if (kind === "product") setParams({ ...switching, record: null, date: ex.id.split(":")[0], product: ex.recordId }, "push");
      else setParams({ ...switching, record: ex.recordId, date: null, product: null }, "push");
    },
    [setParams, tab],
  );
  const openRecord = useCallback((ex: ReconciliationException) => openRecordOf(tab, ex), [openRecordOf, tab]);

  function resolveNext() {
    const visible = filterExceptions(currentQuery.data?.items ?? [], status, query);
    const other = tab === "daily" ? productQuery : dailyQuery;
    const next = visible[0] ?? currentQuery.data?.items[0];
    if (next) openRecord(next);
    else if (other.data?.items[0]) openRecordOf(tab === "daily" ? "product" : "daily", other.data.items[0]);
  }

  function closeRecord() {
    if (pushedRecord.current) {
      pushedRecord.current = false;
      router.back();
    } else {
      setParams({ record: null, date: null, product: null });
    }
  }

  async function handleSave(field: string, source: string, reason: string, label: string) {
    setSaving(true);
    try {
      if (recordId) {
        await saveDaily.mutateAsync({ recordId, field, source, reason });
      } else if (date && product) {
        await saveProduct.mutateAsync({ date, product, source, reason });
      }
      const subject = recordId ? label : product;
      toast({
        title: `${subject} now uses ${source}`,
        description: "Saved to the change history.",
        tone: "success",
      });
      await invalidateBusinessReads(queryClient);
      shell.refresh();
      closeRecord();
    } catch (e) {
      toast({
        title: "Couldn't save your decision",
        description: e instanceof Error ? `${e.message} Your choice is still selected; try again.` : undefined,
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  const current = currentQuery.data?.items ?? [];
  const counts = {
    all: current.length,
    conflict: current.filter((e) => e.status === "conflict").length,
    missing: current.filter((e) => e.status === "missing").length,
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reconciliation"
        status={<ExceptionStatus daily={dailyQuery} product={productQuery} />}
        description="Figures where your sources disagree or one is missing. Pick the source to trust and your reports use it."
        help={<p>Conflict means sources report different values; missing means a source has no value. Fields that agree are hidden. Saving a choice changes Goldy&apos;s resolved view and records your reason; it does not correct the source system.</p>}
        actions={
          <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
            <History aria-hidden="true" />
            Change history
          </Button>
        }
      />

      {dailyQuery.data && productQuery.data ? (
        <DecisionBand daily={dailyQuery.data.total} product={productQuery.data.total} onResolveNext={resolveNext} />
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <Tabs className="max-w-full" value={tab} onValueChange={(v) => setParams({ tab: v === "daily" ? null : v, status: null, page: null })}>
          <TabsList className="h-auto max-w-full flex-wrap" aria-label="Reconciliation categories">
            <TabsTrigger value="daily">
              Daily sales <span className="tabular-nums text-muted-foreground">{dailyQuery.data?.total ?? "—"}</span>
            </TabsTrigger>
            <TabsTrigger value="product">
              Product sales <span className="tabular-nums text-muted-foreground">{productQuery.data?.total ?? "—"}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          attached
          value={status}
          onValueChange={(v) => v && setParams({ status: v === "all" ? null : v })}
          className="max-w-full flex-wrap"
          aria-label="Filter this page by status"
        >
          <ToggleGroupItem value="all">All {counts.all}</ToggleGroupItem>
          <ToggleGroupItem value="conflict">Conflicts {counts.conflict}</ToggleGroupItem>
          <ToggleGroupItem value="missing">Missing {counts.missing}</ToggleGroupItem>
        </ToggleGroup>
        <InformationHint label="About these filters">
          <p>Status counts and search apply to this page of results only. Use the page controls to see other exceptions; no matches here does not mean the other pages have none.</p>
        </InformationHint>

        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setParams({ q: e.target.value })}
            placeholder={tab === "daily" ? "Filter by date" : "Filter by product or date"}
            aria-label="Filter exceptions"
            className="h-9 pl-8"
          />
        </div>
      </div>

      <ExceptionResults result={currentQuery}
        kind={tab}
        status={status}
        query={query}
        selectedId={tab === "daily" ? recordId : product}
        onReview={openRecord}
        keyboardEnabled={!sheetOpen && !historyOpen}
        pagination={{ page, pageSize, total: currentQuery.data?.total ?? 0,
          onPageChange: (value) => setParams({ page: String(value) }),
          onPageSizeChange: (value) => setParams({ size: String(value), page: null }) }}
      />

      <Sheet open={sheetOpen} onOpenChange={(o) => !o && closeRecord()}>
        <SheetContent side="right" className="flex flex-col gap-0 p-0 sm:max-w-md">
          {recordId ? (
            <ReconciliationDrillIn
              fetchRecord={(a, signal) => a.getReconciliationRecord(recordId, { signal })}
              deps={[recordId]}
              onSave={handleSave}
              saving={saving}
            />
          ) : date && product ? (
            <ReconciliationDrillIn
              fetchRecord={(a, signal) => a.getProductRecord(date, product, { signal })}
              deps={[date, product]}
              onSave={handleSave}
              saving={saving}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="right" className="flex flex-col gap-4 overflow-y-auto sm:max-w-md">
          <SheetHeader className="text-left">
            <SheetTitle>Change history</SheetTitle>
            <SheetDescription>Every rule change and manual decision, newest first.</SheetDescription>
          </SheetHeader>
          {auditQuery.isPending ? <LoadingState rows={3} /> : auditQuery.isError ?
            <ErrorState title="Couldn't load change history" message={auditQuery.error.message} onRetry={auditQuery.refetch} /> :
            <ReconciliationAudit entries={auditQuery.data?.items ?? []} /> }
          <TablePagination
            page={auditPage}
            pageSize={auditPageSize}
            total={auditQuery.data?.total ?? 0}
            onPageChange={setAuditPage}
            onPageSizeChange={setAuditPageSize}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
