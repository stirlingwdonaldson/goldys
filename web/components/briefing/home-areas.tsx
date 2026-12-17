import { compare } from "@/components/metrics/delta";
import { DeltaChip } from "@/components/metrics/delta-chip";
import { MissingValue } from "@/components/states/missing-value";
import type { AreaFigures } from "@/lib/home/briefing";
import { formatValue } from "@/lib/format";
import { AREAS } from "@/lib/nav";
import { AreasAtAGlance, type AreaGlance } from "./areas-at-a-glance";

function percent(value: number | null) {
  return value === null ? <MissingValue /> : formatValue(value, "percent");
}

export function HomeAreas({ figures, hrefFor }: { figures: AreaFigures; hrefFor: (href: string) => string }) {
  const area = (href: string) => AREAS.find(item => item.href === href)!;
  const glance = (href: string, rest: Omit<AreaGlance, "label" | "href" | "icon">): AreaGlance => {
    const item = area(href);
    return { label: item.label, href: hrefFor(item.href), icon: item.icon, ...rest };
  };
  const wastageStatus = figures.wastagePercent === null || figures.wastageLimit === null
    ? "missing" as const
    : figures.wastagePercent > figures.wastageLimit ? "outOfBand" as const : "inBand" as const;
  const areas: AreaGlance[] = [
    glance("/sales", {
      figure: {
        label: "Food",
        value: (
          <span className="inline-flex flex-wrap items-center gap-2">
            {percent(figures.foodShare)} · Bev {percent(figures.bevShare)}
            {figures.foodShare !== null && figures.foodShareLastYear !== null
              ? <DeltaChip size="sm" delta={compare({ actual: figures.foodShare, reference: figures.foodShareLastYear, unit: "percent", polarity: "neutral" })} />
              : null}
          </span>
        ),
      },
    }),
    glance("/labour", { figure: { label: "FOH", value: <>{percent(figures.fohPercent)} · BOH {percent(figures.bohPercent)}</> } }),
    glance("/stock", {
      figure: { label: "Wastage", value: <>{percent(figures.wastagePercent)}{figures.wastageLimit !== null ? <span className="font-normal text-muted-foreground"> of sales, limit {formatValue(figures.wastageLimit, "percent")}</span> : null}</> },
      status: wastageStatus,
    }),
    glance("/cash", {
      figure: {
        label: "Takings variance",
        value: figures.takingsVariance === null ? <MissingValue />
          : `${figures.takingsVariance < -0.005 ? "−" : figures.takingsVariance > 0.005 ? "+" : ""}${formatValue(Math.abs(figures.takingsVariance), "currency", { cents: true })}`,
      },
    }),
    glance("/guests", {
      figure: {
        label: "Booked covers",
        value: figures.bookedCovers === null ? <MissingValue /> : (
          <span className="inline-flex flex-wrap items-center gap-2">
            {formatValue(figures.bookedCovers, "count")}
            {figures.bookedCoversLastYear !== null
              ? <DeltaChip size="sm" delta={compare({ actual: figures.bookedCovers, reference: figures.bookedCoversLastYear, unit: "count", polarity: "higherIsBetter" })} />
              : null}
          </span>
        ),
      },
    }),
    glance("/team", { status: "underDevelopment" }),
  ];
  return <AreasAtAGlance areas={areas} />;
}
