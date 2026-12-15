import type { SourceFreshness } from "@/lib/api";
import { cadenceLabel } from "@/lib/data-completeness";
import { formatAgo, formatRecentTime } from "@/lib/format";
import { connectorIssue, type SourceGroup } from "@/lib/sources";

export type VerdictTone = "good" | "attention" | "failed" | "neutral";

export interface SourceVerdict {
  tone: VerdictTone;
  summary: string;
  next: string | null;
}

export function sourceVerdict(group: SourceGroup, freshness: SourceFreshness | null, now: Date = new Date()): SourceVerdict {
  const lastData = freshness?.lastSuccessAt
    ?? (["success", "no_new_data", "notes", "partial"].includes(group.status) ? group.lastRunAt : null);
  const dataPart = lastData ? `Last data ${formatRecentTime(lastData, now)}.` : "No data received yet.";
  const issue = group.failure ? connectorIssue(group.failure.type) : null;

  if (group.status === "running") {
    return { tone: "neutral", summary: `Running now. ${dataPart}`, next: null };
  }
  if (freshness?.signInNeeded) {
    return { tone: "failed", summary: `Sign-in needed. ${dataPart}`, next: "Sign in with Sync OpenTable. Newer bookings stay missing until you do." };
  }
  if (group.status === "never_run" && !group.lastRunAt && !lastData) {
    const setup = issue && !issue.qualification ? issue.title
      : group.syncable ? "Sign in with Sync OpenTable or upload a CSV export"
      : group.runnable ? "Run it once to start collecting"
      : "Connect it so it can send data";
    return { tone: "attention", summary: "Never run. No data received yet.", next: `Set up: ${setup}.` };
  }
  if (group.status === "never_run") {
    return { tone: "neutral", summary: `No recent run recorded. ${dataPart}`, next: null };
  }
  if (group.status === "failed") {
    const ran = group.lastRunAt ? `Last run failed ${formatAgo(group.lastRunAt, now)}.` : "Last run failed.";
    return {
      tone: "failed",
      summary: `${ran} ${dataPart}`,
      next: group.runnable ? "Read what went wrong below, then run it again." : "Read what went wrong below.",
    };
  }
  if (group.status === "partial") {
    return { tone: "attention", summary: `Partly imported. ${dataPart}`, next: "Some records were held back. Day by day shows which days." };
  }
  if (freshness?.stale) {
    return {
      tone: "attention",
      summary: `Late. ${dataPart}`,
      next: `Expected ${cadenceLabel(freshness.expectedEveryMinutes)}. Check its run history for the cause.`,
    };
  }
  return { tone: "good", summary: `Working. ${dataPart}`, next: null };
}
