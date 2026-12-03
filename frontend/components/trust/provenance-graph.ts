import { BadgeCheck, GitMerge, Plug } from "lucide-react";
import type { Provenance, TrustState } from "@/lib/api/types";
import type { ColumnGraph, FlowTone } from "@/components/flow/types";
import { sourceLabel } from "@/lib/rule-logic";
import { TRUST_LABEL } from "./trust-indicator";

const RESOLUTION: Record<string, { title: string; tone: FlowTone }> = {
  agreed: { title: "Sources agree", tone: "ok" },
  rule: { title: "Standing rule", tone: "info" },
  override: { title: "Manual override", tone: "info" },
  conflict: { title: "Unresolved conflict", tone: "warn" },
  single: { title: "Single source", tone: "warn" },
};

const TRUST_TONE: Record<TrustState, FlowTone> = {
  VERIFIED: "ok",
  RESOLVED_BY_RULE: "info",
  MANUALLY_OVERRIDDEN: "info",
  SINGLE_SOURCE: "warn",
  CONFLICTED: "warn",
  INCOMPLETE: "warn",
  NOT_RECEIVED: "missing",
};

const STRATEGY_LABEL: Record<string, string> = {
  priority: "Source priority",
  manual: "Manual decision",
  custom: "Custom logic",
};

export function formatMetricValue(metricId: string, value: number | null): string {
  if (value == null) return "No value";
  if (metricId.startsWith("sales.") || metricId.endsWith(".cost")) {
    return value.toLocaleString("en-AU", { style: "currency", currency: "AUD" });
  }
  return value.toLocaleString();
}

export function buildProvenanceGraph(p: Provenance, metricLabel: string): ColumnGraph {
  const resolution = (p.resolution.kind && RESOLUTION[p.resolution.kind]) || {
    title: "Not resolved",
    tone: "missing" as FlowTone,
  };
  const chosen = p.resolution.source ?? p.trust.authoritativeSource;

  const sources = p.sources.map((s) => {
    const isChosen = chosen != null && s.sourceSystem === chosen;
    const differs = s.value != null && p.resolvedValue != null && s.value !== p.resolvedValue;
    const tone: FlowTone = s.value == null ? "missing" : differs ? "warn" : "neutral";
    return {
      id: `src:${s.sourceSystem}`,
      isChosen,
      data: {
        title: sourceLabel(s.sourceSystem),
        subtitle: s.value == null ? "No data" : formatMetricValue(p.metric, s.value),
        detail: isChosen ? "Chosen source" : differs ? "Disagrees with result" : undefined,
        icon: Plug,
        tone,
      },
    };
  });

  const detailParts = [p.resolution.actor, p.resolution.at ? new Date(p.resolution.at).toLocaleString() : null];
  const resolve = {
    id: "resolve",
    data: {
      title: resolution.title,
      subtitle:
        (p.resolution.kind === "rule" && p.resolution.reason && STRATEGY_LABEL[p.resolution.reason]) ||
        (p.resolution.reason ?? undefined),
      detail: detailParts.filter(Boolean).join(" · ") || undefined,
      icon: GitMerge,
      tone: resolution.tone,
      href: p.resolution.kind === "rule" ? "/resolution-rules" : p.resolution.kind === "conflict" ? "/reconciliation" : undefined,
    },
  };

  const result = {
    id: "result",
    data: {
      title: metricLabel,
      subtitle: formatMetricValue(p.metric, p.resolvedValue),
      detail: TRUST_LABEL[p.trust.state],
      icon: BadgeCheck,
      tone: TRUST_TONE[p.trust.state],
      emphasis: true,
    },
  };

  const edges: ColumnGraph["edges"] = sources.map((s) => ({
    source: s.id,
    target: "resolve",
    tone: s.data.tone === "missing" ? "missing" : s.isChosen ? resolution.tone : "neutral",
  }));
  edges.push({ source: "resolve", target: "result", tone: resolution.tone });

  return {
    columns: [sources.map(({ id, data }) => ({ id, data })), [resolve], [result]],
    edges,
  };
}
