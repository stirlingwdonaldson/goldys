import type { AskTrustState } from "@/lib/api/types";
import { StatusBadge, type StatusKind } from "./status-badge";

const TRUST: Record<AskTrustState, { status: StatusKind; label?: string }> = {
  VERIFIED: { status: "verified" },
  SINGLE_SOURCE: { status: "singleSource" },
  RESOLVED_BY_RULE: { status: "resolvedByRule" },
  MANUALLY_OVERRIDDEN: { status: "decidedByHand" },
  CONFLICTED: { status: "conflict", label: "Sources disagree" },
  INCOMPLETE: { status: "partial", label: "Incomplete" },
  NOT_RECEIVED: { status: "missing", label: "Not received" },
};

export function trustBadge(state: AskTrustState | null): { status: StatusKind; label: string | undefined } {
  if (!state) return { status: "missing", label: "Trust unknown" };
  return { status: TRUST[state].status, label: TRUST[state].label };
}

export function TrustBadge({ state, className }: { state: AskTrustState | null; className?: string }) {
  const { status, label } = trustBadge(state);
  return <StatusBadge status={status} label={label} className={className} />;
}
