import { RiPlugLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

export function NotYetAvailable({ needs, compact = false, className }: {
  needs: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex h-full min-h-0 flex-col justify-center gap-1 rounded-lg border border-dashed p-3 text-muted-foreground",
      compact ? "text-xs" : "items-center p-6 text-center text-sm", className)}>
      <p className="flex items-center gap-1.5 font-medium text-foreground">
        <RiPlugLine aria-hidden className="size-4 shrink-0" />
        Not yet available
      </p>
      <p>{needs}</p>
    </div>
  );
}
