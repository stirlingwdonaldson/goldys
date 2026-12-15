import { Badge } from "@/components/ui/badge";
import type { FailureClass } from "@/lib/api";
import { FAILURE_CLASS } from "@/lib/data-completeness";

export function FailureClassBadge({ failureClass }: { failureClass: FailureClass | null | undefined }) {
  if (!failureClass) return null;
  const meta = FAILURE_CLASS[failureClass];
  return <Badge variant={meta.variant} title={meta.description}>{meta.label}</Badge>;
}
