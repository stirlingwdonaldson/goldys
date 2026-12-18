import { RiLineChartLine } from "@remixicon/react";
import { formatValue, type Unit } from "@/lib/format";
import { cn } from "@/lib/utils";
import { compare, type Polarity } from "./delta";
import { DeltaChip } from "./delta-chip";

export function ProjectedLanding({ projected, reference, referenceLabel, unit, polarity, className }: {
  projected: number;
  reference: number;
  referenceLabel: string;
  unit: Unit;
  polarity: Polarity;
  className?: string;
}) {
  const delta = compare({ actual: projected, reference, unit, polarity, format: { compact: true } });
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground", className)}>
      <RiLineChartLine aria-hidden className="size-4 shrink-0" />
      <span className="rounded-sm border border-dashed px-1.5 text-xs">Projection</span>
      <span>
        On pace for <span className="font-medium text-foreground">{formatValue(projected, unit, { compact: true })}</span>{" "}
        vs {formatValue(reference, unit, { compact: true })} {referenceLabel}
      </span>
      <DeltaChip delta={delta} size="sm" />
    </p>
  );
}
