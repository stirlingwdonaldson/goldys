"use client";

import { ProviderLabel } from "@/components/conversations/provider-label";
import { AnswerText } from "./answer-text";
import { dashboardWrites } from "@/components/dashboards/dashboard-writes";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Info } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ErrorState } from "@/components/states/error-state";
import { isApiError } from "@/lib/api/errors";
import { PermissionDenied } from "@/components/states/permission-denied";
import { WidgetRenderer } from "@/components/widgets/widget-renderer";
import { parseWidgetSpecs } from "@/components/widgets/parse";
import { Button } from "@/components/ui/button";
import { TrustIndicator } from "@/components/trust/trust-indicator";
import type {
  Api,
  DashboardDocument,
  FreshnessState,
  SavedWidget,
  SaveDashboardInput,
  TrustState,
  TrustSummary,
} from "@/lib/api/types";
import type { AnswerPayload, MetricProvenance } from "./types";

interface AnswerBlockProps {
  summary: string;
  answer: AnswerPayload | null;
  error: Error | null;
  onRetry?: () => void;
  api: Api;
}

/** A compact textual summary of a draft widget: render type + metric count (drafts are SavedWidgets). */
function draftWidgetSummary(widget: SavedWidget): string {
  const count = widget.queries.length;
  return `${widget.renderType} · ${count} ${count === 1 ? "metric" : "metrics"}`;
}

/** A human-readable one-liner for a metric's provenance: range + freshness + unresolved periods. */
function provenanceSummary(p: MetricProvenance): string {
  const parts = [
    `${p.range.from} → ${p.range.to}`,
    `data as of ${p.dataFreshness}`,
  ];
  if (p.missingPeriods.length) parts.push(`missing ${p.missingPeriods.join(", ")}`);
  return parts.join(" · ");
}

/** Trust states ordered strongest to weakest; a higher rank is worse (mirrors backend enum ordinal). */
const TRUST_STATE_RANK: Record<TrustState, number> = {
  VERIFIED: 0,
  RESOLVED_BY_RULE: 1,
  MANUALLY_OVERRIDDEN: 2,
  SINGLE_SOURCE: 3,
  CONFLICTED: 4,
  INCOMPLETE: 5,
  NOT_RECEIVED: 6,
};

/** Worst-first freshness ranking: SOURCE_FAILURE > STALE > UNKNOWN > FRESH (mirrors backend). */
const FRESHNESS_RANK: Record<FreshnessState, number> = {
  FRESH: 0,
  UNKNOWN: 1,
  STALE: 2,
  SOURCE_FAILURE: 3,
};

/**
 * Collapses a trace entry's per-metric trust into a single worst-case summary. A tool result must
 * not report "verified" while any of its metrics is stale or conflicted, so the state is the
 * least-trusted {@link TrustState} and the freshness the worst {@link FreshnessState}; the
 * provenance fields come from the first entry attaining the worst state (mirrors the backend
 * `aggregateTrust`). A single metric keeps its trust unchanged.
 */
function worstTrust(trusts: (TrustSummary | null)[]): TrustSummary | null {
  let worst: TrustSummary | null = null;
  let worstFreshness: FreshnessState = "FRESH";
  for (const t of trusts) {
    if (!t) continue;
    if (!worst || TRUST_STATE_RANK[t.state] > TRUST_STATE_RANK[worst.state]) worst = t;
    if (FRESHNESS_RANK[t.freshness] > FRESHNESS_RANK[worstFreshness]) worstFreshness = t.freshness;
  }
  if (!worst) return null;
  return worst.freshness === worstFreshness ? worst : { ...worst, freshness: worstFreshness };
}

function AnswerError({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  if (isApiError(error) && (error.code === "AUTH_REQUIRED" || error.status === 401)) {
    return (
      <div className="space-y-2">
        <ErrorState title="Sign in to continue" message={error.message} />
        <Link href="/login" className="underline">Sign in</Link>
      </div>
    );
  }
  if (isApiError(error) && (error.code === "NOT_PERMITTED" || error.status === 403)) {
    return <PermissionDenied subject="this data" message={error.message} />;
  }
  return <ErrorState title="Couldn't answer your question" message={error.message} onRetry={onRetry} />;
}

/** Full qualifications remain available without interrupting the answer. */
function QueryNotes({ notices, hasConflict }: { notices: string[]; hasConflict: boolean }) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  return notices.length ? (
    <Collapsible role="note" aria-label="Data notes" open={notesOpen} onOpenChange={setNotesOpen}>
      <TooltipProvider delayDuration={200}>
        <Tooltip open={!notesOpen && hintOpen} onOpenChange={setHintOpen}>
          <TooltipTrigger asChild>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className={hasConflict
                ? "group gap-1.5 bg-status-conflict-soft text-xs text-status-conflict"
                : "group gap-1.5 text-xs text-muted-foreground"}>
                <Info className="size-3.5" aria-hidden="true" />
                Query notes ({notices.length})
                <ChevronDown className="size-3.5 group-data-[state=open]:rotate-180" aria-hidden="true" />
              </Button>
            </CollapsibleTrigger>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs text-xs">
            {notices[0].length > 160 ? `${notices[0].slice(0, 157)}…` : notices[0]}
            <span className="mt-1 block">Open for all qualifications and source notes.</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <CollapsibleContent className="space-y-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        <ul className="list-disc space-y-2 pl-4">
          {notices.map((notice, index) => <li key={index}>{notice}</li>)}
        </ul>
      </CollapsibleContent>
      {hasConflict ? <Link href="/reconciliation" className="ml-2 text-xs text-status-conflict underline">Review conflicts</Link> : null}
    </Collapsible>
  ) : null;
}

/** The answer anatomy: summary + widgets + "How I got this" trace + "as of" + notices + draft. */
export function AnswerBlock({ summary, answer, error, api, onRetry }: AnswerBlockProps) {
  const queryClient = useQueryClient();
  const writes = dashboardWrites(api, queryClient);
  const saveMutation = useMutation({ mutationFn: ({ id, input }: { id?: string | null; input: SaveDashboardInput }) => writes.save(input, id) });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<DashboardDocument | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const draft = answer?.draft ?? null;

  async function saveDraft() {
    if (!draft || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const input: SaveDashboardInput = {
        title: draft.title,
        description: draft.description ?? null,
        layout: "grid",
        filters: draft.filters,
        visibility: "PRIVATE",
        widgets: draft.widgets,
      };
      const doc = await saveMutation.mutateAsync({ id: draft.dashboardId, input });
      setSaved(doc);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Couldn't save the dashboard.");
    } finally {
      setSaving(false);
    }
  }

  const hasConflict = answer?.trace.some(entry =>
    entry.provenance.some(provenance => provenance.trust?.state === "CONFLICTED"),
  );
  if (error) return <AnswerError error={error} onRetry={onRetry} />;
  return (
    <div className="space-y-4">
      {answer ? <ProviderLabel provider={answer.provider} model={answer.model} /> : null}
      {summary ? <AnswerText text={summary} /> : null}

      {answer ? <QueryNotes notices={answer.notices} hasConflict={hasConflict ?? false} /> : null}

      {answer ? (
        parseWidgetSpecs(answer.widgets).map((w) => <WidgetRenderer key={w.id} widget={w} />)
      ) : null}

      {draft ? (
        <div className="space-y-3 rounded-lg border p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Dashboard draft
            </p>
            <h3 className="text-base font-semibold">{draft.title}</h3>
            {draft.description ? (
              <p className="text-sm text-muted-foreground">{draft.description}</p>
            ) : null}
          </div>

          {draft.widgets.length ? (
            <ul className="space-y-1 text-sm">
              {draft.widgets.map((w) => (
                <li key={w.id}>{draftWidgetSummary(w)}</li>
              ))}
            </ul>
          ) : null}

          {saved ? (
            <p className="text-sm text-status-success">
              Dashboard saved:{" "}
              <Link href="/dashboards" className="underline">
                {saved.title}
              </Link>
            </p>
          ) : (
            <div className="space-y-2">
              <Button onClick={saveDraft} disabled={saving}>
                {saving ? "Saving…" : "Save dashboard"}
              </Button>
              {saveError ? (
                <p role="alert" className="text-sm text-destructive">
                  {saveError}
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {answer?.trace.length ? (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer underline">How I got this</summary>
          <div className="mt-1 space-y-2">
            {answer.trace.map((t, i) => {
              const trust = worstTrust(t.provenance.map((p) => p.trust));
              return (
                <div key={i} className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>
                      {t.tool} — {t.description}
                    </span>
                    {trust ? (
                      // A non-null representative value tells TrustIndicator to show freshness
                      // ("stale", "source failed", "updated X ago") rather than a missing reason.
                      <TrustIndicator trust={trust} value={trust.state === "NOT_RECEIVED" ? null : 1} />
                    ) : null}
                  </div>
                  {t.provenance.length ? (
                    <ul className="ml-3 space-y-1 border-l pl-3">
                      {t.provenance.map((p, j) => (
                        <li key={j}>
                          <span className="font-medium text-foreground">{p.metric}</span>
                          <span> {provenanceSummary(p)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
            <p>As of {answer.asOf}</p>
          </div>
        </details>
      ) : null}
    </div>
  );
}
