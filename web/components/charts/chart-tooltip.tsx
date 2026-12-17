"use client";

import { ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { formatValue, type Unit } from "@/lib/format";

export function ValueTooltip({ unit, hidden = [] }: { unit: Unit; hidden?: string[] }) {
  return (
    <ChartTooltip
      cursor={{ fillOpacity: 0.5 }}
      content={(
        <ChartTooltipContent
          className="glass bg-popover"
          formatter={(value, name, item) => hidden.includes(String(item.dataKey)) ? null : (
            <div className="flex w-full items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span aria-hidden className="size-2 rounded-[2px]" style={{ background: item.color ?? item.payload?.fill }} />
                {name}
              </span>
              <span className="font-medium text-foreground">
                {typeof value === "number" ? formatValue(value, unit)
                  : Array.isArray(value) && value.every(part => typeof part === "number") ? `${formatValue(value[0], unit)} to ${formatValue(value[1], unit)}`
                  : "No data"}
              </span>
            </div>
          )}
        />
      )}
    />
  );
}
