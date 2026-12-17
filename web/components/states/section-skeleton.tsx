import { CHART_HEIGHT, type ChartHeight } from "@/components/charts/chart-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTileSkeleton, type MetricTileSize } from "@/components/metrics/metric-tile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { SectionStatusView } from "./section-status";

export function MetricsSkeleton({ count = 3, size = "md", columns = 3 }: {
  count?: number;
  size?: MetricTileSize;
  columns?: 3 | 4 | 5;
}) {
  return (
    <MetricGrid columns={columns}>
      {Array.from({ length: count }, (_, index) => <MetricTileSkeleton key={index} size={size} />)}
    </MetricGrid>
  );
}

export function CardSkeleton({ title, height = "md", size = "default" }: {
  title?: string;
  height?: ChartHeight;
  size?: "default" | "sm";
}) {
  return (
    <Card size={size}>
      <CardHeader>
        {title ? <CardTitle className="font-semibold">{title}</CardTitle> : <Skeleton className="h-5 w-40" />}
      </CardHeader>
      <CardContent>
        <div className={cn(size === "sm" ? "h-8" : CHART_HEIGHT[height], "min-w-0")}>
          <SectionStatusView status={{ kind: "loading" }} />
        </div>
      </CardContent>
    </Card>
  );
}

export function PageSkeleton({ title }: { title?: string }) {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <header className="flex min-h-8 items-center">
        {title ? <h1 className="text-2xl font-semibold">{title}</h1> : <Skeleton className="h-8 w-48" />}
      </header>
      <MetricsSkeleton />
      <CardSkeleton height="lg" />
      <CardSkeleton />
    </div>
  );
}
