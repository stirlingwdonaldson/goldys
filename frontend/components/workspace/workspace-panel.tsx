"use client";

import Link from "next/link";
import { History, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller";
import { WorkspaceAttachments } from "./workspace-files";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InlineError } from "@/components/states/inline-error";
import { PermissionDenied } from "@/components/states/permission-denied";
import { isApiError } from "@/lib/api/errors";
import type { WorkspaceApi, WorkspaceFollowUp, WorkspaceJob } from "@/lib/api/workspace";
import { isWorking, useWorkspace } from "./use-workspace";
import { useWorkspaceCommands, type WorkspaceCommands } from "./use-workspace-commands";
import { WorkspaceMessages } from "./workspace-messages";
import { WorkspaceQueue } from "./workspace-queue";
import { WorkspacePicker } from "./workspace-picker";
import { WorkspaceUsage } from "./workspace-usage";
import { WorkspaceComposer } from "./workspace-composer";

const stateTones = { QUEUED: "info", RUNNING: "info", COMPLETED: "success", CANCELLED: "missing", INTERRUPTED: "conflict", FAILED: "failed", BUDGET_EXHAUSTED: "conflict" } as const;

const states = { QUEUED: "Waiting for a worker", RUNNING: "Investigating", COMPLETED: "Completed", CANCELLED: "Stopped", INTERRUPTED: "Interrupted", FAILED: "Failed", BUDGET_EXHAUSTED: "Budget exhausted" };

export function WorkspacePanel({ api, jobId, select }: { api: WorkspaceApi; jobId: string | null; select: (id: string | null) => void }) {
  const queries = useWorkspace(api, jobId);
  const { history, investigation, followUps } = queries;
  const job = investigation.data;
  const commands = useWorkspaceCommands(api, job, select);
  const errors = [history.error, investigation.error, followUps.error, commands.send.error, commands.action.error];
  const denied = errors.some(error => isApiError(error) && (error.status === 403 || error.code === "NOT_PERMITTED"));
  const signedOut = errors.some(error => isApiError(error) && (error.status === 401 || error.code === "AUTH_REQUIRED"));
  if (signedOut) return <div className="p-6"><InlineError>Sign in again to read this investigation.</InlineError><Link href="/login" className="underline">Sign in</Link></div>;
  if (denied) return <div className="space-y-4 p-6"><PermissionDenied subject="this investigation" message="Access has changed. Restricted history is unavailable." /><Button variant="outline" onClick={() => select(null)}>Start a new conversation</Button></div>;
  const unavailable = Boolean(jobId && (!job || !investigation.isFetchedAfterMount || !followUps.isFetchedAfterMount || investigation.error || followUps.error));
  return <div className="flex min-h-0 flex-1 flex-col">
    <Collapsible className="shrink-0 border-b">
      <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="m-2"><History aria-hidden="true" />Your investigations<ChevronDown aria-hidden="true" /></Button></CollapsibleTrigger>
      <CollapsibleContent className="max-h-60 overflow-y-auto px-4 pb-4 md:px-6"><WorkspacePicker api={api} history={history} select={select} /></CollapsibleContent>
    </Collapsible>
    <MessageScrollerProvider autoScroll key={jobId ?? "new"}>
    <MessageScroller className="flex-1">
    <MessageScrollerViewport aria-label="Conversation">
    <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-6 px-4 py-8 md:px-6">
      {jobId ? <InvestigationContent api={api} queries={queries} commands={commands} /> : <div className="my-auto space-y-6 py-10">
        <div className="space-y-3"><h2 className="text-2xl font-semibold tracking-tight">What would you like to know?</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">Sales, labour and the numbers behind your pub. Ask a question, then explore the detail.</p></div>
        <div className="flex flex-wrap gap-2">{["What were sales last week?", "Compare sales for the last two weeks", "How much did we sell yesterday?"].map(prompt => <Button key={prompt} variant="outline" className="h-auto whitespace-normal py-3 text-left" onClick={() => { commands.setQuestion(prompt); document.getElementById("workspace-question")?.focus(); }}>{prompt}</Button>)}</div>
      </div>}
      {commands.action.error ? <InlineError className={commands.action.error.code === "WORKSPACE_CONFLICT" ? "bg-status-conflict-soft text-status-conflict" : undefined}>{commands.action.error.message} Refresh to see the current queue before trying again.</InlineError> : null}
      {commands.send.error ? <InlineError className={commands.send.error.code === "WORKSPACE_CONFLICT" ? "bg-status-conflict-soft text-status-conflict" : undefined}>{commands.uncertain ? "Delivery is uncertain. Retry sending the same message to check acceptance without duplicating it." : commands.send.error.message}</InlineError> : null}
    </MessageScrollerContent>
    </MessageScrollerViewport>
    <MessageScrollerButton />
    </MessageScroller>
    </MessageScrollerProvider>
    {job?.readOnly ? <div className="mx-auto w-full max-w-3xl space-y-2 px-6 py-4"><p className="text-sm text-muted-foreground">Recovered archive · Read only. Previous access cannot be verified for continuing work or opening files.</p><Button variant="outline" onClick={() => select(null)}>Start new chat</Button></div> : <WorkspaceComposer usage={<WorkspaceUsage job={unavailable ? undefined : job} />} attachments={<WorkspaceAttachments key={unavailable ? "unavailable" : job?.id ?? "new"} api={api} jobId={unavailable ? undefined : job?.id} disabled={unavailable || commands.busy || commands.uncertain} />} commands={commands} working={isWorking(job)} disabled={unavailable} stop={() => { if (job) commands.action.mutate(() => api.stopWorkspaceJob(job.id)); }} />}
  </div>;
}

function InvestigationContent({ api, queries, commands }: { api: WorkspaceApi; queries: ReturnType<typeof useWorkspace>; commands: WorkspaceCommands }) {
  const { investigation, followUps } = queries;
  if (investigation.error || followUps.error) return <InlineError>Couldn’t refresh this investigation. Saved content is hidden until access is checked. <Button variant="link" onClick={() => void commands.refresh()}>Reconnect</Button></InlineError>;
  if (!investigation.isFetchedAfterMount || !followUps.isFetchedAfterMount || !investigation.data) return <p role="status">Loading investigation…</p>;
  return <InvestigationResult api={api} job={investigation.data} queue={followUps.data ?? []} commands={commands} />;
}

function InvestigationResult({ api, job, queue, commands }: { api: WorkspaceApi; job: WorkspaceJob; queue: WorkspaceFollowUp[]; commands: WorkspaceCommands }) {
  const { busy, uncertain, action, submit } = commands;
  const working = isWorking(job);
  let status = "Completed output is preserved. Findings may be incomplete; queued messages are cancelled.";
  if (working) status = "Work continues if you leave this page. Follow-ups wait for the current turn to finish.";
  if (job.state === "BUDGET_EXHAUSTED") status = "The next request would exceed the A$5 investigation charge reservation ceiling. Completed results remain available; no further model or search work ran.";
  if (job.state === "COMPLETED") status = "Saved investigation. Data qualifications remain part of each result.";
  return <>
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-background py-2">
      <Badge variant={stateTones[job.state]}>{working ? <span aria-hidden="true" className="mr-2 inline-flex gap-1">{[0, 1, 2].map(index => <span key={index} className="size-1 rounded-full bg-current motion-safe:animate-pulse" style={{ animationDelay: `${index * 180}ms` }} />)}</span> : null}{states[job.state]}</Badge>
    </div>
    <p role="status" className="text-xs text-muted-foreground">{status}</p>
    <WorkspaceMessages job={job} />
    {!job.readOnly && (job.state === "INTERRUPTED" || job.state === "FAILED") ? <div className="space-y-2"><p className="text-sm text-muted-foreground">Retry starts a new attempt with the original question. Taken follow-ups are not replayed.</p><Button variant="outline" disabled={busy || uncertain} onClick={() => submit(job.prompt, true)}>Retry investigation</Button></div> : null}
    <WorkspaceQueue items={queue} busy={busy || uncertain || Boolean(job.readOnly)}
      edit={(id, prompt, done) => action.mutate(() => api.editWorkspaceFollowUp(job.id, id, prompt), { onSuccess: done })}
      remove={id => action.mutate(() => api.removeWorkspaceFollowUp(job.id, id))} />
  </>;
}
