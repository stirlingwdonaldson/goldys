import { cn } from "@/lib/utils";
import type { Series, SeriesStyle } from "./series";

function Swatch({ color, style }: { color: string; style: SeriesStyle }) {
  if (style === "band") return <span aria-hidden className="h-2.5 w-4 rounded-[3px] opacity-25" style={{ background: color }} />;
  if (style === "bar") return <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: color }} />;
  if (style === "mark") return <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: color }} />;
  return (
    <span aria-hidden className={cn("w-4 border-t-2", style === "dashed" && "border-dashed", style === "faint" && "border-t-[1.5px]")}
      style={{ borderColor: color }} />
  );
}

export function SeriesLegend({ series, className }: { series: readonly Series[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground", className)}>
      {series.map(item => (
        <li key={item.key} className="flex items-center gap-1.5">
          <Swatch color={item.color} style={item.style} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
