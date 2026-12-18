import Link from "next/link";
import { COMPARISON_LABELS, resolveComparisons } from "@/components/metrics/comparisons";
import { DeltaChip } from "@/components/metrics/delta-chip";
import type { MetricTileProps } from "@/components/metrics/metric-tile";
import { Card } from "@/components/ui/card";
import { formatValue } from "@/lib/format";

type Headline = Pick<MetricTileProps, "label" | "unit" | "polarity" | "figure" | "comparisons" | "href">;

function Value({ headline }: { headline: Headline }) {
  const { figure, unit, polarity, comparisons = [] } = headline;
  switch (figure.kind) {
    case "value": {
      const [primary] = resolveComparisons({ actual: figure.value, comparisons, unit, polarity, format: { compact: true } });
      return (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-lg font-semibold">{formatValue(figure.value, unit, { compact: unit === "currency" })}</span>
          {primary ? (
            <>
              <DeltaChip delta={primary.delta} size="sm" />
              <span className="text-xs text-muted-foreground">vs {COMPARISON_LABELS[primary.kind].toLowerCase()} {formatValue(primary.value, unit, { compact: true })}</span>
            </>
          ) : null}
        </span>
      );
    }
    case "missing":
      return <span className="text-sm text-muted-foreground"><span aria-hidden>— </span>{figure.reason}</span>;
    case "notYetAvailable":
      return <span className="text-sm text-muted-foreground">Not yet available</span>;
    case "denied":
      return <span className="text-sm text-muted-foreground">No access</span>;
    case "loading":
      return <span className="text-sm text-muted-foreground">Loading</span>;
  }
}

export function LastWeekRow({ title = "Last week", headlines, action }: {
  title?: string;
  headlines: Headline[];
  action?: React.ReactNode;
}) {
  return (
    <Card size="sm" className="@container px-(--card-spacing)">
      <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:gap-6">
        <div className="flex items-center justify-between gap-3 @3xl:contents">
          <h2 className="shrink-0 font-semibold @3xl:order-first">{title}</h2>
          <div className="@3xl:order-last @3xl:ml-auto">{action}</div>
        </div>
        <dl className="grid grid-cols-1 gap-3 @lg:grid-cols-3 @3xl:flex-1 @3xl:gap-6">
          {headlines.map(headline => (
            <div key={headline.label} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">
                {headline.href ? <Link href={headline.href} className="underline-offset-4 hover:text-foreground hover:underline">{headline.label}</Link> : headline.label}
              </dt>
              <dd><Value headline={headline} /></dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}
