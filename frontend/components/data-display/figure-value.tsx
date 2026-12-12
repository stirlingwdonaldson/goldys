import { EMPTY } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A formatted figure that stays visibly and audibly missing when there is no value.
 * Screen readers hear the reason ("Not available: not in latest count") instead of a bare dash.
 */
export function FigureValue({ value, text, missing = "not available", className }: {
  value: number | null | undefined;
  /** Formatted text for a present value. */
  text: string;
  /** Why the value is missing, read to assistive technology. */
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
