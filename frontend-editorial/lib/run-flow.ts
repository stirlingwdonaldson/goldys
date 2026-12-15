import type { FailureClass, IngestionRunEvidence } from "./api/types";

export type RunFlowTone = "ok" | "warn" | "fail" | "missing" | "info" | "neutral";

export type RunStepId = "fetch" | "raw" | "parse" | "canonicalize" | "enrich" | "outcome";

export interface RunStepLog {
  at: string | null;
  title: string;
  detail: string | null;
  tone: RunFlowTone;
}

export interface RunProblem {
  id: string;
  stepId: RunStepId;
  scope: string;
  failureType: string;
  failureClass: FailureClass | null;
  message: string | null;
  at: string;
  severity: "fail" | "warn";
  retainedRawIds: string[];
  shortDescription: string;
}

export interface RunStep {
  id: RunStepId;
  title: string;
  subtitle: string;
  description: string;
  tone: RunFlowTone;
  logs: RunStepLog[];
  problems: RunProblem[];
}

const STAGE_STEP: Record<string, RunStepId> = {
  PARSED: "parse",
  CANONICALIZED: "canonicalize",
  ENRICHED: "enrich",
};

const STEP_TITLE: Record<RunStepId, string> = {
  fetch: "Fetch",
  raw: "Raw evidence",
  parse: "Parse",
  canonicalize: "Canonicalize",
  enrich: "Enrich",
  outcome: "Run outcome",
};

const STEP_DESCRIPTION: Record<RunStepId, string> = {
  fetch: "The connector's request and source response.",
  raw: "Byte-faithful evidence retained before parsing.",
  parse: "The retained payload becomes structured source rows.",
  canonicalize: "Source rows become the canonical business facts.",
  enrich: "Stored evidence gains PDF, identity or metadata detail.",
  outcome: "The terminal run result and its recorded evidence.",
};

function failureStep(type: string): RunStepId {
  const match = /^PROCESSING_(PARSED|CANONICALIZED|ENRICHED)_FAILED$/.exec(type);
  if (match) return STAGE_STEP[match[1]];
  if (type === "SALE_ITEM_METADATA_UNOBSERVED" || type === "RECEIPT_EVIDENCE_UNVERIFIED") return "outcome";
  return "fetch";
}

function failureSeverity(type: string): "fail" | "warn" {
  return type === "SALE_ITEM_METADATA_UNOBSERVED" || type === "RECEIPT_EVIDENCE_UNVERIFIED" ? "warn" : "fail";
}

function problemId(type: string, at: string, scope: string, index: number): string {
  return `${at}:${type}:${scope}:${index}`;
}

function shortText(message: string | null, fallback: string): string {
  const value = message ?? fallback;
  return value.length > 160 ? `${value.slice(0, 157)}…` : value;
}

export function buildRunProblems(evidence: IngestionRunEvidence): RunProblem[] {
  const failures = evidence.failures.length
    ? evidence.failures
    : evidence.reasons.map((reason) => ({ ...reason, scopes: [], note: false }));
  const problems: RunProblem[] = [];
  for (const failure of failures) {
    const stepId = failureStep(failure.type);
    const severity = failure.note ? "warn" : failureSeverity(failure.type);
    if (failure.scopes.length === 0) {
      problems.push({
        id: problemId(failure.type, failure.at, "Not attributed", problems.length),
        stepId,
        scope: "Not attributed",
        failureType: failure.type,
        failureClass: failure.failureClass ?? null,
        message: failure.message,
        at: failure.at,
        severity,
        retainedRawIds: [],
        shortDescription: shortText(failure.message, failure.type),
      });
      continue;
    }
    for (const scope of failure.scopes) {
      problems.push({
        id: problemId(scope.failureType, failure.at, scope.scope, problems.length),
        stepId,
        scope: scope.scope,
        failureType: scope.failureType,
        failureClass: failure.failureClass ?? null,
        message: failure.message,
        at: failure.at,
        severity,
        retainedRawIds: scope.retainedRawIds,
        shortDescription: shortText(failure.message, `${scope.scope}: ${scope.failureType}`),
      });
    }
  }
  return problems;
}

function stageTone(outcomes: string[]): RunFlowTone {
  if (outcomes.includes("FAILED")) return "fail";
  if (outcomes.includes("SUCCESS")) return "ok";
  if (outcomes.includes("EMPTY")) return "warn";
  return "neutral";
}

function stageLogs(evidence: IngestionRunEvidence, stage: string): RunStepLog[] {
  return evidence.stages
    .filter((row) => row.stage === stage)
    .map((row) => ({
      at: row.at,
      title: `${row.dataset} · ${row.outcome.toLowerCase()}`,
      detail: null,
      tone: row.outcome === "FAILED" ? "fail" : row.outcome === "SUCCESS" ? "ok" : "warn",
    }));
}

function stageSubtitle(evidence: IngestionRunEvidence, stage: string): string {
  const rows = evidence.stages.filter((row) => row.stage === stage);
  if (rows.length === 0) return "Not recorded";
  return `${rows.length} ${rows.length === 1 ? "entry" : "entries"}`;
}

function fetchLogs(evidence: IngestionRunEvidence, problems: RunProblem[]): RunStepLog[] {
  const failureLogs = problems
    .filter((problem) => problem.stepId === "fetch")
    .map((problem) => ({
      at: problem.at,
      title: `${problem.scope} · ${problem.failureType}`,
      detail: problem.message,
      tone: problem.severity,
    }));
  return [
    { at: evidence.startedAt, title: "Run started", detail: evidence.connectorName, tone: "neutral" as const },
    { at: null, title: "Acquired", detail: String(evidence.acquired), tone: "neutral" as const },
    ...failureLogs,
  ];
}

function rawLogs(evidence: IngestionRunEvidence): RunStepLog[] {
  const logs: RunStepLog[] = evidence.rawRecords.map((raw) => ({
    at: null,
    title: raw.fetcherIdentity,
    detail: `${raw.deliveryRef ?? raw.rawId} · sha256 ${raw.sha256.slice(0, 16)}…${raw.parentRawId ? ` · parent ${raw.parentRawId}` : ""}`,
    tone: "ok",
  }));
  if (evidence.moreRawRecords) {
    logs.push({ at: null, title: "More evidence retained", detail: "Only the first 100 references are returned.", tone: "info" });
  }
  return logs;
}

function outcomeTone(status: string): RunFlowTone {
  switch (status) {
    case "SUCCESS":
    case "NO_NEW_DATA":
      return "ok";
    case "PARTIAL":
      return "warn";
    case "FAILED":
      return "fail";
    case "RUNNING":
      return "info";
    default:
      return "neutral";
  }
}

function outcomeLogs(evidence: IngestionRunEvidence, problems: RunProblem[]): RunStepLog[] {
  const logs: RunStepLog[] = [
    { at: null, title: "Recorded outcome", detail: evidence.recordedStatus, tone: outcomeTone(evidence.recordedStatus) },
  ];
  if (evidence.processed != null || evidence.deferred != null) {
    logs.push({
      at: null,
      title: "Processing counters",
      detail: `processed ${evidence.processed ?? "not recorded"} · deferred ${evidence.deferred ?? "not recorded"}`,
      tone: "neutral",
    });
  }
  for (const problem of problems) {
    logs.push({
      at: problem.at,
      title: `${problem.scope} · ${problem.failureType}`,
      detail: problem.message,
      tone: problem.severity,
    });
  }
  for (const id of evidence.companionRunIds) {
    logs.push({ at: null, title: "Companion scope evidence", detail: id, tone: "info" });
  }
  if (evidence.recoveryRunId) {
    logs.push({ at: null, title: "Verified recovery run", detail: evidence.recoveryRunId, tone: "ok" });
  }
  return logs;
}

export function buildRunSteps(evidence: IngestionRunEvidence): RunStep[] {
  const problems = buildRunProblems(evidence);
  const fetchProblems = problems.filter((problem) => problem.stepId === "fetch");
  const rawTone: RunFlowTone = evidence.rawRecords.length > 0 ? "ok" : evidence.recordedStatus === "NO_NEW_DATA" ? "ok" : "missing";
  return [
    {
      id: "fetch",
      title: STEP_TITLE.fetch,
      subtitle: evidence.connectorName,
      description: STEP_DESCRIPTION.fetch,
      tone: fetchProblems.some((problem) => problem.severity === "fail") ? "fail" : fetchProblems.length ? "warn" : "ok",
      logs: fetchLogs(evidence, problems),
      problems: fetchProblems,
    },
    {
      id: "raw",
      title: STEP_TITLE.raw,
      subtitle: `${evidence.rawRecords.length}${evidence.moreRawRecords ? "+" : ""} retained`,
      description: STEP_DESCRIPTION.raw,
      tone: rawTone,
      logs: rawLogs(evidence),
      problems: [],
    },
    {
      id: "parse",
      title: STEP_TITLE.parse,
      subtitle: stageSubtitle(evidence, "PARSED"),
      description: STEP_DESCRIPTION.parse,
      tone: stageTone(evidence.stages.filter((row) => row.stage === "PARSED").map((row) => row.outcome)),
      logs: stageLogs(evidence, "PARSED"),
      problems: problems.filter((problem) => problem.stepId === "parse"),
    },
    {
      id: "canonicalize",
      title: STEP_TITLE.canonicalize,
      subtitle: stageSubtitle(evidence, "CANONICALIZED"),
      description: STEP_DESCRIPTION.canonicalize,
      tone: stageTone(evidence.stages.filter((row) => row.stage === "CANONICALIZED").map((row) => row.outcome)),
      logs: stageLogs(evidence, "CANONICALIZED"),
      problems: problems.filter((problem) => problem.stepId === "canonicalize"),
    },
    {
      id: "enrich",
      title: STEP_TITLE.enrich,
      subtitle: stageSubtitle(evidence, "ENRICHED"),
      description: STEP_DESCRIPTION.enrich,
      tone: stageTone(evidence.stages.filter((row) => row.stage === "ENRICHED").map((row) => row.outcome)),
      logs: stageLogs(evidence, "ENRICHED"),
      problems: problems.filter((problem) => problem.stepId === "enrich"),
    },
    {
      id: "outcome",
      title: STEP_TITLE.outcome,
      subtitle: evidence.recordedStatus,
      description: STEP_DESCRIPTION.outcome,
      tone: outcomeTone(evidence.recordedStatus),
      logs: outcomeLogs(evidence, problems),
      problems: problems.filter((problem) => problem.stepId === "outcome"),
    },
  ];
}
