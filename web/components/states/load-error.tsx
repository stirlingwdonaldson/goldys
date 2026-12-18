import { RiErrorWarningLine, RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LoadError({ what, onRetry, className }: {
  what: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div role="alert" className={cn("flex h-full min-h-0 flex-col items-center justify-center gap-2 p-6 text-center text-sm", className)}>
      <p className="flex items-center gap-1.5 font-medium text-bad">
        <RiErrorWarningLine aria-hidden className="size-4 shrink-0" />
        Couldn&apos;t load {what}
      </p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RiRefreshLine data-icon="inline-start" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}
