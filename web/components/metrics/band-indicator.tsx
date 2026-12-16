import { MissingValue } from "@/components/states/missing-value";
import { formatValue, type Unit } from "@/lib/format";
import { cn } from "@/lib/utils";
import { bandPosition, compareToBand, type Band } from "./delta";
import { DeltaChip } from "./delta-chip";

export function BandIndicator({ label, value, band, unit, size = "default", className }: {
  label: string;
  value: number | null;
  band: Band;
  unit: Unit;
  size?: "sm" | "default";
  className?: string;
}) {
  const position = bandPosition(value ?? band.min, band);
  const delta = value === null ? null : compareToBand({ actual: value, band, unit, format: { compact: true } });
  const bandText = `${formatValue(band.min, unit, { compact: true })} to ${formatValue(band.max, unit, { compact: true })}`;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className={cn("font-medium", size === "sm" ? "text-xs" : "text-sm")}>{label}</span>
        <span className="flex items-center gap-2">
          <span className={cn("font-semibold", size === "sm" ? "text-sm" : "text-lg")}>
            {value === null ? <MissingValue /> : formatValue(value, unit, { compact: true })}
          </span>
          {delta ? <DeltaChip delta={delta} size="sm" /> : null}
        </span>
      </div>
      <div role="img" aria-label={`${label}: ${value === null ? "no data" : formatValue(value, unit)}, band ${bandText}`}
        className={cn("relative w-full rounded-full bg-muted", size === "sm" ? "h-1.5" : "h-2.5")}>
        <div className="absolute inset-y-0 rounded-full bg-good/35" style={{ left: `${position.start}%`, width: `${position.end - position.start}%` }} />
        {value !== null ? (
            <div className={cn("absolute top-1/2 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card",
              delta?.tone === "bad" ? "bg-bad" : "bg-foreground", size === "sm" ? "h-3.5" : "h-5")}
              style={{ left: `${position.marker}%` }} />
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">Band {bandText}</p>
    </div>
  );
}
