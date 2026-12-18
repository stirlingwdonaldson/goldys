import { RiCheckboxCircleLine, type RemixiconComponentType } from "@remixicon/react";
import { cn } from "@/lib/utils";

export function EmptyState({ message, icon: Icon = RiCheckboxCircleLine, children, className }: {
  message: string;
  icon?: RemixiconComponentType;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex h-full min-h-0 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground", className)}>
      <p className="flex items-center gap-1.5">
        <Icon aria-hidden className="size-4 shrink-0" />
        {message}
      </p>
      {children}
    </div>
  );
}
