import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "./empty-state";
import { LoadError } from "./load-error";
import { NotYetAvailable } from "./not-yet-available";
import { PermissionDenied } from "./permission-denied";

export type SectionStatus =
  | { kind: "ready" }
  | { kind: "loading" }
  | { kind: "empty"; message: string }
  | { kind: "error"; what: string; onRetry?: () => void }
  | { kind: "denied"; what: string }
  | { kind: "notYetAvailable"; needs: string };

export const READY: SectionStatus = { kind: "ready" };

export function SectionStatusView({ status }: { status: Exclude<SectionStatus, { kind: "ready" }> }) {
  switch (status.kind) {
    case "loading":
      return (
        <div aria-busy className="flex h-full flex-col gap-3" role="status">
          <span className="sr-only">Loading</span>
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="min-h-8 flex-1" />
        </div>
      );
    case "empty":
      return <EmptyState message={status.message} />;
    case "error":
      return <LoadError what={status.what} onRetry={status.onRetry} />;
    case "denied":
      return <PermissionDenied what={status.what} />;
    case "notYetAvailable":
      return <NotYetAvailable needs={status.needs} />;
  }
}
