import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Series } from "./series";
import { SeriesLegend } from "./series-legend";

export const CHART_HEIGHT = { sm: "h-40", md: "h-56", lg: "h-72" } as const;
export type ChartHeight = keyof typeof CHART_HEIGHT;

export function ChartCard({ title, description, headline, action, legend, status, height = "md", children }: {
  title: string;
  description?: string;
  headline?: React.ReactNode;
  action?: React.ReactNode;
  legend?: readonly Series[];
  status?: SectionStatus;
  height?: ChartHeight;
  children: React.ReactNode;
}) {
  const ready = !status || status.kind === "ready";
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <CardTitle className="font-semibold">{title}</CardTitle>
          {headline && ready ? headline : null}
        </div>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {action ? <CardAction>{action}</CardAction> : legend && ready ? (
          <CardAction><SeriesLegend series={legend} className="justify-end" /></CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className={cn(CHART_HEIGHT[height], "min-w-0")}>
          {ready ? children : <SectionStatusView status={status} />}
        </div>
      </CardContent>
    </Card>
  );
}
