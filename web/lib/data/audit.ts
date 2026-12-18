import type { ReconciliationAuditEntry } from "@/lib/api/types";
import { subjectOf } from "./conflicts";
import { sourceName } from "./sources";

export const AUDIT_PAGE_SIZE = 50;

export interface AuditLine { id: string; at: string; by: string; what: string; reason: string | null }

const RULE_VERB: Record<string, string> = { created: "added the rule for", updated: "changed the rule for", deleted: "removed the rule for" };

export function auditLine(entry: ReconciliationAuditEntry, index: number): AuditLine {
  const subject = subjectOf(entry.entityType, entry.fieldKey);
  const what = entry.kind === "override"
    ? entry.change === "removed" ? `Stopped choosing a figure for ${subject}` : `Chose ${entry.source ? sourceName(entry.source) : "a source"} for ${subject}`
    : `${RULE_VERB[entry.change] ?? "changed the rule for"} ${subject}`.replace(/^\w/, letter => letter.toUpperCase());
  return { id: `${entry.at}:${index}`, at: entry.at, by: entry.by, what, reason: entry.reason };
}
