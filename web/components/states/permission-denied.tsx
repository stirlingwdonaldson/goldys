import { RiLockLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

export function PermissionDenied({ what, compact = false, className }: {
  what: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div role="status" className={cn("flex h-full min-h-0 flex-col justify-center gap-1 text-muted-foreground",
      compact ? "text-xs" : "items-center p-6 text-center text-sm", className)}>
      <p className="flex items-center gap-1.5 font-medium text-foreground">
        <RiLockLine aria-hidden className="size-4 shrink-0" />
        No access
      </p>
      <p>You can&apos;t see {what}. An owner can give you access.</p>
    </div>
  );
}
