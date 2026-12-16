import { MissingValue } from "@/components/states/missing-value";
import { formatValue, type Unit } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface MixPart {
  label: string;
  value: number | null;
  color: string;
}

export function MixSplit({ parts, unit, size = "default", className }: {
  parts: MixPart[];
  unit: Unit;
  size?: "sm" | "default";
  className?: string;
}) {
  const known = parts.filter((part): part is MixPart & { value: number } => part.value !== null);
  const total = known.reduce((sum, part) => sum + part.value, 0);
  const complete = known.length === parts.length;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div aria-hidden className={cn("flex w-full gap-0.5 overflow-hidden rounded-full bg-muted", size === "sm" ? "h-2" : "h-3")}>
        {complete && total > 0 ? known.map(part => (
          <div key={part.label} style={{ width: `${(part.value / total) * 100}%`, background: part.color }} />
        )) : null}
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1">
        {parts.map(part => (
          <div key={part.label} className={cn("flex items-baseline gap-1.5", size === "sm" ? "text-xs" : "text-sm")}>
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden className="size-2.5 self-center rounded-[3px]" style={{ background: part.color }} />
              {part.label}
            </dt>
            <dd className="font-medium">
              {part.value === null ? <MissingValue /> : formatValue(part.value, unit, { compact: true })}
              {part.value !== null && complete && total > 0 ? (
                <span className="ml-1 font-normal text-muted-foreground">{Math.round((part.value / total) * 100)}%</span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
