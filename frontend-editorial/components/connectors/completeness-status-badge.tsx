import { Badge } from "@/components/ui/badge";
import type { CompletenessDayStatus } from "@/lib/api";
import { DAY_STATUS } from "@/lib/data-completeness";

export function CompletenessStatusBadge({ status }: { status: CompletenessDayStatus }) {
  const meta = DAY_STATUS[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
