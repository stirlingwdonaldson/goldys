import { MissingValue } from "@/components/states/missing-value";
import { formatValue, type Unit } from "@/lib/format";
import { cn } from "@/lib/utils";
import { compare, type Delta, type Polarity } from "./delta";
import { DeltaChip } from "./delta-chip";
import type { Figure } from "./figure";

type Shown = Exclude<Figure, { kind: "loading" } | { kind: "notYetAvailable" }>;

const MOVE_WORD = { up: "up", down: "down", flat: "level" } as const;

export function periodDelta(actual: number, reference: number, unit: Unit, polarity: Polarity): Delta {
  const delta = compare({ actual, reference, unit, polarity });
  return { ...delta, word: MOVE_WORD[delta.direction] };
}

function why(figure: Shown): string {
  if (figure.kind === "denied") return `You don't have access to ${figure.what}`;
  return figure.kind === "missing" ? figure.reason : "";
}

export function PeriodComparison({ label, figure, previous, against, unit, polarity, className }: {
  label: string;
  figure: Shown;
  previous: Shown;
  against: string;
  unit: Unit;
  polarity: Polarity;
  className?: string;
}) {
  const both = figure.kind === "value" && previous.kind === "value";
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", className)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold tabular-nums">{figure.kind === "value" ? formatValue(figure.value, unit) : <MissingValue reason={why(figure)} />}</span>
      {both ? <DeltaChip size="sm" delta={periodDelta(figure.value, previous.value, unit, polarity)} /> : null}
      <span className="text-xs text-muted-foreground">
        {previous.kind === "value" ? `vs ${formatValue(previous.value, unit)} ${against}` : `${against}: ${why(previous)}`}
        {figure.kind === "value" && figure.note ? `. ${figure.note.text}` : null}
      </span>
    </div>
  );
}
