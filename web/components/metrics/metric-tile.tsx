import Link from "next/link";
import { Hint } from "@/components/controls/hint";
import { NotYetAvailable } from "@/components/states/not-yet-available";
import { PermissionDenied } from "@/components/states/permission-denied";
import { TrustNote } from "@/components/states/trust-note";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatValue, type Unit } from "@/lib/format";
import { cn } from "@/lib/utils";
import { COMPARISON_LABELS, resolveComparisons, type Comparison } from "./comparisons";
import { DeltaChip } from "./delta-chip";
import type { Polarity } from "./delta";
import type { Figure } from "./figure";

export type MetricTileSize = "lg" | "md" | "sm";

export interface MetricTileProps {
  label: string;
  unit: Unit;
  polarity: Polarity;
  figure: Figure;
  comparisons?: readonly Comparison[];
  qualification?: string;
  href?: string;
  size?: MetricTileSize;
  footer?: React.ReactNode;
  note?: React.ReactNode;
  updatedAt?: string;
  precise?: boolean;
}

const VALUE_SIZE: Record<MetricTileSize, string> = {
  lg: "text-[clamp(1.5rem,19cqi,3rem)]/none",
  md: "text-[clamp(1.25rem,22cqi,2.25rem)]/none",
  sm: "text-[clamp(1rem,22cqi,1.5rem)]/none",
};
const MIN_HEIGHT: Record<MetricTileSize, string> = { lg: "min-h-48", md: "min-h-40", sm: "min-h-24" };

function Comparisons({ actual, comparisons, unit, polarity, size }: {
  actual: number;
  comparisons: readonly Comparison[];
  unit: Unit;
  polarity: Polarity;
  size: MetricTileSize;
}) {
  const resolved = resolveComparisons({ actual, comparisons, unit, polarity, format: { compact: true } });
  if (!resolved.length) return null;
  const [primary, ...rest] = resolved;
  const shown = size === "sm" ? [] : rest;
  return (
    <dl className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <dt className="sr-only">{COMPARISON_LABELS[primary.kind]}</dt>
        <dd className="contents">
          <DeltaChip delta={primary.delta} size={size === "sm" ? "sm" : "default"} />
          <span className="text-sm text-muted-foreground">
            vs {COMPARISON_LABELS[primary.kind].toLowerCase()} {formatValue(primary.value, unit, { compact: true })}
          </span>
        </dd>
      </div>
      {shown.map(comparison => (
        <div key={comparison.kind} className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
          <dd><DeltaChip delta={comparison.delta} variant="plain" /></dd>
          <dt>vs {COMPARISON_LABELS[comparison.kind].toLowerCase()} {formatValue(comparison.value, unit, { compact: true })}</dt>
        </div>
      ))}
    </dl>
  );
}

function Body({ figure, unit, polarity, comparisons, size, precise }: Pick<MetricTileProps, "figure" | "unit" | "polarity" | "comparisons" | "precise"> & { size: MetricTileSize }) {
  switch (figure.kind) {
    case "loading":
      return (
        <div className="flex flex-col gap-2" role="status" aria-busy>
          <span className="sr-only">Loading</span>
          <Skeleton className={cn("w-2/3", size === "sm" ? "h-6" : "h-9")} />
          <Skeleton className="h-5 w-1/2" />
        </div>
      );
    case "notYetAvailable":
      return <NotYetAvailable compact needs={figure.needs} className="flex-1" />;
    case "denied":
      return <PermissionDenied compact what={figure.what} />;
    case "missing":
      return (
        <div className="flex flex-col gap-1">
          <p className={cn("font-semibold tracking-tight text-muted-foreground", VALUE_SIZE[size])}>
            <span aria-hidden>—</span><span className="sr-only">No value</span>
          </p>
          <p className="text-xs text-muted-foreground">{figure.reason}</p>
        </div>
      );
    case "value":
      return (
        <div className="flex flex-col gap-3">
          <p className={cn("font-semibold tracking-tight", VALUE_SIZE[size],
            figure.note && "underline decoration-caution decoration-dotted decoration-2 underline-offset-[6px]")}>
            {formatValue(figure.value, unit, { compact: unit === "currency" && size !== "lg", precise })}
          </p>
          {figure.note ? <TrustNote kind={figure.note.kind}>{figure.note.text}</TrustNote> : null}
          {comparisons?.length ? <Comparisons actual={figure.value} comparisons={comparisons} unit={unit} polarity={polarity} size={size} /> : null}
        </div>
      );
  }
}

export function MetricTile({ label, unit, polarity, figure, comparisons, qualification, href, size = "md", footer, note, updatedAt, precise }: MetricTileProps) {
  const heading = (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <h3 className={cn("text-muted-foreground", size === "sm" ? "text-xs" : "text-sm")}>{label}</h3>
      {qualification ? <span className="text-xs text-muted-foreground">{qualification}</span> : null}
    </div>
  );
  const content = (
    <div className="flex flex-col gap-3">
      {heading}
      <Body figure={figure} unit={unit} polarity={polarity} comparisons={comparisons} size={size} precise={precise} />
    </div>
  );
  const link = href ? (
    <Link href={href} className="flex flex-1 flex-col gap-(--card-spacing) outline-none">
      {content}
    </Link>
  ) : null;
  return (
    <Card size={size === "sm" ? "sm" : "default"} className={cn("@container relative px-(--card-spacing)", MIN_HEIGHT[size],
      href && "transition-shadow has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring hover:shadow-md")}>
      {link && updatedAt ? <Hint content={`Updated ${updatedAt}`}>{link}</Hint> : link ?? content}
      {footer}
      {note ? <div className="mt-auto border-t border-border/60 pt-3 text-xs text-muted-foreground">{note}</div> : null}
    </Card>
  );
}

export function MetricTileSkeleton({ size = "md" }: { size?: MetricTileSize }) {
  return (
    <Card size={size === "sm" ? "sm" : "default"} className={cn("@container px-(--card-spacing)", MIN_HEIGHT[size])}>
      <div className="flex flex-col gap-3">
        <Skeleton className={cn("w-1/3", size === "sm" ? "h-4" : "h-5")} />
        <Body figure={{ kind: "loading" }} unit="count" polarity="neutral" size={size} />
      </div>
    </Card>
  );
}
