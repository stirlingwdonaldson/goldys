"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Database,
  FileSearch,
  GitMerge,
  Plug,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { FlowCanvas } from "@/components/flow/flow-canvas";
import type { ColumnGraph, FlowTone } from "@/components/flow/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { formatDateTime } from "@/lib/format";
import { connectorIssue } from "@/lib/sources";
import { buildRunSteps, type RunProblem, type RunStep, type RunStepId, type RunStepLog } from "@/lib/run-flow";
import type { IngestionRunEvidence } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { FailureClassBadge } from "@/components/connectors/failure-class-badge";

const STEP_ICON: Record<RunStepId, LucideIcon> = {
  fetch: Plug,
  raw: Database,
  parse: FileSearch,
  canonicalize: GitMerge,
  enrich: Sparkles,
  outcome: CheckCircle2,
};

const TONE_TEXT: Record<FlowTone, string> = {
  ok: "text-status-success",
  warn: "text-status-conflict",
  fail: "text-destructive",
  missing: "text-muted-foreground",
  info: "text-status-info",
  neutral: "text-foreground",
};

const TONE_BADGE: Record<FlowTone, "success" | "conflict" | "failed" | "neutral" | "info"> = {
  ok: "success",
  warn: "conflict",
  fail: "failed",
  missing: "neutral",
  info: "info",
  neutral: "neutral",
};

function buildGraph(steps: RunStep[]): ColumnGraph {
  return {
    columns: [
      steps.map((step) => ({
        id: step.id,
        data: {
          title: step.title,
          subtitle: step.subtitle,
          detail: step.description,
          icon: STEP_ICON[step.id],
          tone: step.tone,
          drill: step.id,
        },
      })),
    ],
    edges: steps.slice(1).map((step, index) => {
      const source = steps[index];
      return {
        source: source.id,
        target: step.id,
        tone: step.tone === "fail" || step.tone === "warn" ? step.tone : "neutral",
      };
    }),
  };
}

export function IngestionRunFlow({ data }: { data: IngestionRunEvidence }) {
  const steps = useMemo(() => buildRunSteps(data), [data]);
  const graph = useMemo(() => buildGraph(steps), [steps]);
  const [selectedId, setSelectedId] = useState<RunStepId | null>(null);
  const selected = steps.find((step) => step.id === selectedId) ?? null;
  const [activeProblem, setActiveProblem] = useState(0);
  const [fullProblem, setFullProblem] = useState<RunProblem | null>(null);
  const problemRefs = useRef(new Map<string, HTMLDivElement>());
  const sectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedId(null);
    setActiveProblem(0);
    setFullProblem(null);
    problemRefs.current.clear();
  }, [data.runId]);

  useEffect(() => {
    if (!selected || selected.problems.length === 0) return;
    setActiveProblem(0);
    const timeout = window.setTimeout(() => {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timeout);
  }, [selectedId, selected]);

  function nextProblem(problems: RunProblem[]) {
    if (problems.length < 2) return;
    const next = (activeProblem + 1) % problems.length;
    setActiveProblem(next);
    window.requestAnimationFrame(() =>
      problemRefs.current.get(problems[next].id)?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="run-flow-title">
      <div>
        <h3 id="run-flow-title" className="text-sm font-semibold">Run flow</h3>
        <p className="text-xs text-muted-foreground">Select a step to see its retained logs. A red step contains recorded problems; open it for the affected data and full evidence.</p>
      </div>
      <FlowCanvas graph={graph} ariaLabel="Ingestion run flow: fetch, raw evidence, parse, canonicalize, enrich and outcome" height={520} onDrill={(id) => setSelectedId(id as RunStepId)} />
      {selected ? (
        <div ref={sectionRef} className="space-y-4 rounded-lg border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold">{selected.title}</h4>
                <Badge variant={TONE_BADGE[selected.tone]}>{selected.subtitle}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{selected.description}</p>
            </div>
            {selected.problems.length > 1 ? (
              <Button variant="outline" size="sm" onClick={() => nextProblem(selected.problems)}>
                Go to next <ChevronRight aria-hidden="true" />
              </Button>
            ) : null}
          </div>
          {selected.problems.length > 0 ? (
            <ProblemList
              problems={selected.problems}
              activeProblem={activeProblem}
              onOpen={setFullProblem}
              register={(problem, node) => {
                if (node) problemRefs.current.set(problem.id, node);
                else problemRefs.current.delete(problem.id);
              }}
            />
          ) : null}
          <StepLogs logs={selected.logs} />
        </div>
      ) : (
        <p className="rounded-lg border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">Select a step in the diagram to inspect its logs.</p>
      )}
      <ProblemDialog problem={fullProblem} onOpenChange={(open) => !open && setFullProblem(null)} />
    </section>
  );
}

function ProblemList({
  problems,
  activeProblem,
  onOpen,
  register,
}: {
  problems: RunProblem[];
  activeProblem: number;
  onOpen: (problem: RunProblem) => void;
  register: (problem: RunProblem, node: HTMLDivElement | null) => void;
}) {
  return (
    <div className="overflow-hidden rounded-md border border-destructive/30 bg-destructive-soft/20">
      <div className="border-b border-destructive/20 bg-muted/30 px-4 py-2">
        <p className="text-sm font-medium">Problems in this step</p>
        <p className="text-xs text-muted-foreground">Red text marks the recorded bad data. Hover for a short description; select a line for the full description.</p>
      </div>
      <div className="max-h-[360px] overflow-y-auto p-2">
        {problems.map((problem, index) => (
          <div
            key={problem.id}
            ref={(node) => register(problem, node)}
            className={cn("rounded-md border-l-2 px-4 py-2 transition-colors", index === activeProblem ? "border-destructive bg-destructive-soft/40" : "border-destructive/40")}
          >
            <HoverCard openDelay={150} closeDelay={50}>
              <HoverCardTrigger asChild>
                <button type="button" className="block w-full text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring" onClick={() => onOpen(problem)}>
                  <span className="flex gap-2 font-mono text-sm">
                    <span aria-hidden="true" className="select-none text-destructive">-</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-foreground">{problem.scope}</span>
                      <span className="block text-destructive">{problem.failureType}</span>
                      {problem.message ? <span className="mt-2 block whitespace-normal text-xs text-destructive/90">{problem.message}</span> : null}
                    </span>
                  </span>
                </button>
              </HoverCardTrigger>
              <HoverCardContent align="start" className="w-80">
                <p className="text-sm font-medium">{problem.scope}</p>
                <p className="mt-2 text-xs text-destructive">{problem.failureType}</p>
                <p className="mt-2 text-xs text-muted-foreground">{problem.shortDescription}</p>
              </HoverCardContent>
            </HoverCard>
          </div>
        ))}
      </div>
    </div>
  );
}

function StepLogs({ logs }: { logs: RunStepLog[] }) {
  if (logs.length === 0) return <p className="text-sm text-muted-foreground">No retained logs for this step.</p>;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Step logs</p>
      <ol className="space-y-2">
        {logs.map((log, index) => (
          <li key={`${log.title}:${log.at ?? "none"}:${index}`} className="rounded-md border bg-muted/20 px-4 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={cn("text-sm font-medium", TONE_TEXT[log.tone])}>{log.title}</p>
              {log.at ? <time className="text-xs text-muted-foreground" dateTime={log.at}>{formatDateTime(log.at)}</time> : null}
            </div>
            {log.detail ? <p className="mt-2 wrap-break-word text-xs text-muted-foreground">{log.detail}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

function ProblemDialog({ problem, onOpenChange }: { problem: RunProblem | null; onOpenChange: (open: boolean) => void }) {
  const guidance = problem ? connectorIssue(problem.failureType) : null;
  return (
    <Dialog open={!!problem} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        {problem && guidance ? (
          <>
            <DialogHeader>
              <DialogTitle className="pr-8 wrap-break-word">{problem.scope}</DialogTitle>
              <DialogDescription>{guidance.title}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 text-sm">
              <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-destructive">{problem.failureType}</span><FailureClassBadge failureClass={problem.failureClass} /></p>
              <p>{problem.message ?? "No further operator detail was recorded."}</p>
              <p className="text-muted-foreground">{guidance.guidance}</p>
              <p className="text-xs text-muted-foreground">Recorded {formatDateTime(problem.at)}</p>
              {problem.retainedRawIds.length > 0 ? (
                <div>
                  <p className="text-xs font-medium">Retained raw references</p>
                  <ul className="mt-2 space-y-2">
                    {problem.retainedRawIds.map((id) => <li key={id} className="break-all font-mono text-xs text-muted-foreground">{id}</li>)}
                  </ul>
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
