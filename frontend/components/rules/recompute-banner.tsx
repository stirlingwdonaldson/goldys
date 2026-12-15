import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import type { RecomputeStatus } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

interface RecomputeBannerProps {
  status: RecomputeStatus;
  onRetry?: () => void;
}

export function RecomputeBanner({ status }: RecomputeBannerProps) {
  if (status.state === "recomputing") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-transparent bg-status-info-soft p-4 text-sm text-status-info">
        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Rules changed. Recomputing your figures…</span>
      </div>
    );
  }

  if (status.state === "failed") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-transparent bg-destructive-soft p-4 text-sm text-destructive">
        <AlertCircle className="h-4 w-4" aria-hidden="true" />
        <span>Recompute failed. Figures may not reflect your latest rules yet.</span>
      </div>
    );
  }

  if (status.state === "complete" && status.lastChangedAt) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-transparent bg-status-success-soft p-4 text-sm text-status-success">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        <span>Figures last recomputed {formatDateTime(status.lastChangedAt)}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-xl border p-4 text-sm text-muted-foreground">
      <RefreshCw className="h-4 w-4" aria-hidden="true" />
      <span>Figures have never been recomputed from these rules.</span>
    </div>
  );
}
