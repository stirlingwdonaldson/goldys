import { RiPlugLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

export function NotYetAvailable({ needs, compact = false, className }: {
  needs: string;
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    return (
      <div className={cn("flex flex-col gap-1.5", className)}>
        <p className="text-base font-medium text-muted-foreground">Not yet available</p>
        <p className="text-xs text-muted-foreground">{needs}</p>
      </div>
    );
  }
  return (
    <div className={cn("flex h-full min-h-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground", className)}>
      <p className="flex items-center gap-1.5 font-medium text-foreground">
        <RiPlugLine aria-hidden className="size-4 shrink-0" />
        Not yet available
      </p>
      <p>{needs}</p>
    </div>
  );
}
