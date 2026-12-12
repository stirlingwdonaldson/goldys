import { EMPTY } from "@/lib/format";
import { cn } from "@/lib/utils";

export function FigureValue({ value, text, missing = "not available", className }: {
  value: number | null | undefined;
  text: string;
  missing?: string;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return <span className={cn("tabular-nums text-muted-foreground", className)}>
      <span aria-hidden="true">{EMPTY}</span><span className="sr-only">Not available: {missing}</span>
    </span>;
  }
  return <span className={cn("tabular-nums", className)}>{text}</span>;
}
