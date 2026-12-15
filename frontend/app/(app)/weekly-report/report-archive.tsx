"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Download, FileCheck, MoreHorizontal, RotateCw } from "lucide-react";
import { formatFullDay } from "@/lib/format";
import { formatWeekRange } from "@/components/reports/weekly-figures";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import type { WeeklyReport, WeeklyReportIssueSummary } from "@/lib/api/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { DataTable } from "@/components/data-table/data-table";
import { QueryRegion } from "@/components/states/query-region";
import { FrozenReportView } from "./frozen-report-view";

export function ReportArchive({ report, from, weeks, disabled = false, onRefresh, refreshing = false }: { report?: WeeklyReport; from: string; weeks: number; disabled?: boolean; onRefresh: () => void; refreshing?: boolean }) {
  const api = useApi();
  const { demo } = useDemoMode();
  const router = useRouter();
  const params = useSearchParams();
  const cache = useQueryClient();
  const mode = params.get("reportArchive");
  const id = params.get("reportSnapshot") ?? "";
  const prior = params.get("corrects") || null;
  const rawOffset = Number(params.get("archiveOffset") ?? 0);
  const offset = Number.isInteger(rawOffset) && rawOffset >= 0 && rawOffset <= 1_000_000 ? rawOffset : 0;
  const open = mode === "history" || mode === "draft" || mode === "issued";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const drafts = useQuery({ queryKey: ["weeklyDraft", demo, id], enabled: mode === "draft" && !!id,
    queryFn: ({ signal }) => api.getWeeklyReportDraft(id, { signal }) });
  const issues = useQuery({ queryKey: ["weeklyIssue", demo, id], enabled: mode === "issued" && !!id,
    queryFn: ({ signal }) => api.getIssuedWeeklyReport(id, { signal }) });
  const history = useQuery({ queryKey: ["weeklyIssues", demo, from, weeks, offset], enabled: mode === "history",
    queryFn: ({ signal }) => api.listIssuedWeeklyReports(from, weeks, offset, { signal }) });
  const snapshot = mode === "draft" ? drafts.data : issues.data?.snapshot;
  const snapshotQuery = mode === "draft" ? drafts : issues;

  function navigate(nextMode: string, nextId = "", previous: string | null = null, nextOffset = 0) {
    const next = new URLSearchParams(params.toString());
    next.set("reportArchive", nextMode);
    next.delete("reportPanel"); next.delete("reportTab");
    if (nextId) next.set("reportSnapshot", nextId); else next.delete("reportSnapshot");
    if (previous) next.set("corrects", previous); else next.delete("corrects");
    if (nextOffset) next.set("archiveOffset", String(nextOffset)); else next.delete("archiveOffset");
    setMessage(""); setReason(""); setConfirm(false);
    router.push(`/weekly-report?${next}`, { scroll: false });
  }
  function openHistory() {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    navigate("history");
  }
  function close() {
    const next = new URLSearchParams(params.toString());
    for (const key of ["reportArchive", "reportSnapshot", "corrects", "archiveOffset"]) next.delete(key);
    setConfirm(false); setMessage("");
    router.replace(`/weekly-report?${next}`, { scroll: false });
  }
  async function prepare(correction = false) {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setBusy(true); setMessage("");
    const source = correction && snapshot ? snapshot.report : report;
    if (!source) { setBusy(false); return; }
    try {
      const draft = await api.createWeeklyReportDraft(source.from, source.weeks.length);
      if (!active.current) return;
      cache.setQueryData(["weeklyDraft", demo, draft.id], draft);
      navigate("draft", draft.id, correction ? id : null);
    } catch (error) { if (active.current) setMessage(error instanceof Error ? error.message : "Couldn't prepare a frozen report."); }
    finally { if (active.current) setBusy(false); }
  }
  async function issue() {
    if (!snapshot || (prior && !reason.trim())) return;
    setBusy(true); setMessage("");
    try {
      const issued = await api.issueWeeklyReport({ draftId: snapshot.id, priorIssueId: prior, correctionReason: prior ? reason.trim() : null });
      if (!active.current) return;
      cache.setQueryData(["weeklyIssue", demo, issued.id], issued);
      await cache.invalidateQueries({ queryKey: ["weeklyIssues", demo] });
      if (active.current) navigate("issued", issued.id);
    } catch (error) { if (active.current) setMessage(error instanceof Error ? error.message : "Issuance could not be confirmed. Retry this preview to check its outcome."); }
    finally { if (active.current) { setBusy(false); setConfirm(false); } }
  }
  async function download() {
    if (!snapshot) return;
    setBusy(true); setMessage("");
    try {
      const workbook = await api.getWeeklyReportWorkbook(mode === "draft" ? "drafts" : "issued", id);
      const bytes = Uint8Array.from(atob(workbook.base64), char => char.charCodeAt(0));
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), byte => byte.toString(16).padStart(2, "0")).join("");
      if (digest !== workbook.sha256 || digest !== snapshot.workbookSha256) throw new Error("The retained spreadsheet failed its integrity check. Please retry.");
      if (!active.current) return;
      const url = URL.createObjectURL(new Blob([bytes], { type: workbook.contentType }));
      const link = document.createElement("a"); link.href = url; link.download = workbook.filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { if (active.current) setMessage(error instanceof Error ? error.message : "Couldn't download the retained spreadsheet."); }
    finally { if (active.current) setBusy(false); }
  }
  return <>
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild><Button variant="outline" aria-label="More report actions"><MoreHorizontal aria-hidden="true" />More</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={refreshing} onSelect={onRefresh}><RotateCw aria-hidden="true" />{refreshing ? "Refreshing…" : "Refresh figures"}</DropdownMenuItem>
        <DropdownMenuItem disabled={!report || disabled || busy} onSelect={() => prepare()}><FileCheck aria-hidden="true" />Prepare issue</DropdownMenuItem>
        <DropdownMenuItem disabled={busy} onSelect={openHistory}><Archive aria-hidden="true" />Report history</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {!open && message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
    <Sheet open={open} onOpenChange={isOpen => { if (!isOpen) close(); }}>
      <SheetContent className="overflow-y-auto sm:max-w-6xl" onCloseAutoFocus={event => { if (trigger.current?.isConnected) { event.preventDefault(); trigger.current.focus(); } }}>
        <SheetHeader className="pr-8"><SheetTitle>{mode === "history" ? "Issued reports" : mode === "draft" ? "Review frozen report" : "Issued report"}</SheetTitle>
          <SheetDescription>{demo ? "Demo only: reports are kept for this demo session. " : ""}{mode === "history" ? `History for ${weeks} week${weeks === 1 ? "" : "s"} from ${formatFullDay(from)}.` : "Original figures, qualifications and spreadsheet are retained. Current permissions govern access."}</SheetDescription></SheetHeader>
        <div className="mt-6 space-y-6">
          {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
          {mode === "history" ? <QueryRegion query={history} subject="issued reports">
            <DataTable<WeeklyReportIssueSummary, unknown> data={history.data?.items ?? []} pageSize={false} getRowId={item => item.id} emptyMessage="No reports have been issued for this period."
              columns={[
                { accessorKey: "issuedAt", header: "Issued at", cell: ({ row }) => <span className="tabular-nums">{new Date(row.original.issuedAt).toLocaleString("en-AU", { timeZone: snapshot?.report.timezone ?? "Australia/Melbourne" })}</span> },
                { accessorKey: "issuedBy", header: "Issued by" },
                { id: "kind", header: "Version", cell: ({ row }) => row.original.priorIssueId ? "Correction" : "Original" },
                { id: "open", header: "Report", cell: ({ row }) => <Button variant="outline" size="sm" onClick={() => navigate("issued", row.original.id)}>Open retained report</Button> },
              ]} />
            <div className="flex gap-2"><Button variant="outline" disabled={!offset || history.isFetching} onClick={() => navigate("history", "", null, Math.max(0, offset - 25))}>Newer</Button><Button variant="outline" disabled={!history.data?.hasMore || history.isFetching} onClick={() => navigate("history", "", null, offset + 25)}>Older</Button></div>
          </QueryRegion> : <QueryRegion query={snapshotQuery} subject="retained report">{snapshot ? <>
            <div className="space-y-2 text-sm"><Badge variant={mode === "issued" ? "info" : "neutral"}>{mode === "issued" ? "Issued and retained" : "Frozen preview, not issued"}</Badge>
              <p>{formatWeekRange(snapshot.report.from, snapshot.report.to)}. Generated {new Date(snapshot.report.generatedAt).toLocaleString("en-AU", { timeZone: snapshot.report.timezone })}</p>
              {mode === "issued" && issues.data ? <p>Issued by {issues.data.issuedBy} on {new Date(issues.data.issuedAt).toLocaleString("en-AU", { timeZone: snapshot?.report.timezone ?? "Australia/Melbourne" })}</p> : null}
              {mode === "issued" && issues.data?.priorIssueId ? <div className="space-y-2"><p>Correction reason: {issues.data.correctionReason}</p><Button variant="outline" size="sm" onClick={() => navigate("issued", issues.data!.priorIssueId!)}>Open previous issue</Button></div> : null}
              {mode === "draft" ? <p className="text-muted-foreground">This preview was captured when prepared and may differ from the live report. Review its figures and qualifications before issuing. {prior ? "This will be a linked correction; the prior issue remains unchanged." : "The issue will retain this exact snapshot."}</p> : null}
            </div>
            <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={download} disabled={busy || snapshotQuery.isFetching || !!snapshotQuery.error}><Download aria-hidden="true" />Download retained Excel</Button>
              {mode === "issued" ? <Button variant="outline" onClick={() => prepare(true)} disabled={busy || snapshotQuery.isFetching || !!snapshotQuery.error}>Prepare correction</Button> : <Button onClick={() => setConfirm(true)} disabled={busy || snapshotQuery.isFetching || !!snapshotQuery.error || (!!prior && !reason.trim())}>Issue this report</Button>}
              <Button variant="outline" onClick={() => navigate("history")}>Back to history</Button>
            </div>
            {mode === "draft" && prior ? <div className="space-y-2"><Label htmlFor="report-correction-reason">Correction reason</Label><Textarea id="report-correction-reason" value={reason} onChange={event => setReason(event.target.value)} maxLength={2000} required disabled={busy} /></div> : null}
            <FrozenReportView key={snapshot.id} report={snapshot.report} />
          </> : null}</QueryRegion>}
        </div>
      </SheetContent>
    </Sheet>
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogHeader><DialogTitle>{prior ? "Issue this correction?" : "Issue this report?"}</DialogTitle><DialogDescription>This retains the reviewed figures, source qualifications and spreadsheet. It does not certify completeness or send the report to anyone. Future changes require a linked correction.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>Cancel</Button><Button disabled={busy} onClick={issue}>{busy ? "Issuing…" : "Confirm issue"}</Button></DialogFooter></DialogContent></Dialog>
  </>;
}
