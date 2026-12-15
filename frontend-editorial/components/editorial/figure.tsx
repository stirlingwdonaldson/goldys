import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { InformationHint } from "@/components/data-display/information-hint";
import { Sparkline } from "@/components/data-display/sparkline";
import type { StatDelta } from "@/components/data-display/stat-card";
import { cn } from "@/lib/utils";
import { Kicker } from "./type";

interface FigureStatProps {
  label: string;
  /** Formatted value. `null` renders the missing state, never 0. */
  value: string | null;
  /** Why the value is missing; required in practice whenever value is null. */
  missingReason?: string;
  note?: ReactNode;
  delta?: StatDelta;
  spark?: (number | null)[];
  help?: ReactNode;
  size?: "lg" | "md";
  className?: string;
}

const DELTA_TONE = { good: "text-status-success", bad: "text-destructive", neutral: "text-muted-foreground" } as const;

/** One editorial figure: kicker label, large serif numeral, a delta and a line of context. */
export function FigureStat({ label, value, missingReason, note, delta, spark, help, size = "lg", className }: FigureStatProps) {
  const Arrow = delta?.direction === "up" ? ArrowUpRight : delta?.direction === "down" ? ArrowDownRight : Minus;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-center gap-1">
        <Kicker>{label}</Kicker>
        {help ? <InformationHint label={`About ${label}`}>{help}</InformationHint> : null}
      </div>
      {value === null ? (
        <p className={cn("tabular-nums text-muted-foreground/60", size === "lg" ? "text-figure" : "text-headline")}>
          —<span className="sr-only"> unavailable</span>
        </p>
      ) : (
        <p className={cn("tabular-nums", size === "lg" ? "text-figure" : "text-headline")}>{value}</p>
      )}
      {value === null && missingReason ? <p className="text-xs text-status-missing">{missingReason}</p> : null}
      {delta ? (
        <p className={cn("inline-flex items-center gap-0.5 text-xs font-medium tabular-nums", DELTA_TONE[delta.tone])}>
          <Arrow className="size-3.5" aria-hidden="true" />
          {delta.label}
        </p>
      ) : null}
      {note ? <div className="text-xs text-muted-foreground">{note}</div> : null}
      {spark ? <Sparkline values={spark} className="mt-1 h-8 w-full" /> : null}
    </div>
  );
}

/** A row of figures separated by vertical hairlines, wrapping to a grid on narrow screens. */
export function FigureRow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4 md:gap-x-0 md:divide-x md:divide-foreground/5 md:[&>*:not(:first-child)]:pl-6 md:[&>*]:pr-6",
        className,
      )}
    >
      {children}
    </div>
  );
}
