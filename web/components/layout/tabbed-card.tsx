"use client";

import { SegmentedControl } from "@/components/controls/segmented-control";
import { SeriesLegend } from "@/components/charts/series-legend";
import type { Series } from "@/components/charts/series";
import { Qualifications } from "@/components/states/qualifications";
import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCardView } from "@/lib/url-state/hooks";

export interface CardView<T extends string> {
  value: T;
  label: string;
  description?: string;
  legend?: readonly Series[];
  status?: SectionStatus;
  chart?: boolean;
  notices?: readonly string[];
  content: React.ReactNode;
}

export function TabbedCard<T extends string>({ title, viewKey, views }: {
  title: string;
  viewKey: string;
  views: readonly CardView<T>[];
}) {
  const [value, setValue] = useCardView(viewKey, views.map(view => view.value));
  const view = views.find(candidate => candidate.value === value) ?? views[0];
  const ready = !view.status || view.status.kind === "ready";
  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <CardTitle className="font-semibold">{title}</CardTitle>
          <SegmentedControl size="sm" ariaLabel={`${title} view`} value={view.value} onValueChange={setValue}
            options={views.map(option => ({ value: option.value, label: option.label }))} />
        </div>
        {view.description || (view.legend && view.legend.length > 1 && ready) ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            {view.description ? <CardDescription>{view.description}</CardDescription> : null}
            {view.legend && view.legend.length > 1 && ready ? <SeriesLegend series={view.legend} /> : null}
          </div>
        ) : null}
      </CardHeader>
      <CardContent>
        {view.status && view.status.kind !== "ready" ? <SectionStatusView status={view.status} />
          : view.chart ? <div className="h-80 min-w-0">{view.content}</div> : view.content}
        <Qualifications notices={view.notices} className="mt-4" />
      </CardContent>
    </Card>
  );
}
