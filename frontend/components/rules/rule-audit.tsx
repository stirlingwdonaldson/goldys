import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { entityLabel, fieldLabel } from "@/lib/rule-logic";
import type { RuleAuditEntry } from "@/lib/api";

export function RuleAudit({ entries }: { entries: RuleAuditEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">No changes yet.</p>;
  }

  return (
    <div className="rounded-lg border">
      {entries.map((e, i) => (
        <div
          key={`${e.ruleId ?? "deleted"}:${e.at}:${i}`}
          className={`flex items-center justify-between gap-4 p-4 ${i > 0 ? "border-t" : ""}`}
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">
              {entityLabel(e.entityType)}, {fieldLabel(e.entityType, e.fieldKey)}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {e.by}, {formatDateTime(e.at)}
            </p>
          </div>
          <Badge variant={e.change === "deleted" ? "destructive" : "secondary"}>{e.change}</Badge>
        </div>
      ))}
    </div>
  );
}
