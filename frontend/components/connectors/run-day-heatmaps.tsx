"use client";

import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DayCoverageHeatmap } from "@/components/data-display/day-coverage-heatmap";
import { SourceTile } from "@/components/sources/source-tile";
import type { RunHistorySourceDaily } from "@/lib/api/types";
import { ALL_SOURCES, runDayCoverage, sourcesWithRuns } from "@/lib/run-history";
import { sourceIdentity } from "@/lib/sources";

export function RunDayHeatmaps({ daily }: { daily: RunHistorySourceDaily }) {
  const sources = sourcesWithRuns(daily);
  const tabs = [ALL_SOURCES, ...sources].map(source => {
    const coverage = runDayCoverage(daily, source);
    return { source, coverage, problemDays: coverage.days.filter(day => day.status === "partial" || day.status === "missing").length };
  });
  return <Card className="flex flex-col gap-3 p-4" role="group" aria-labelledby="run-days-title">
    <div>
      <h3 id="run-days-title" className="text-sm font-semibold">Errors by day</h3>
      <p className="mt-1 text-xs text-muted-foreground">Worst run outcome each day, by the venue&apos;s calendar ({daily.zone}). All sources overlays every source; hover a day for its runs.</p>
    </div>
    {sources.length === 0 ? <p role="status" className="text-sm text-muted-foreground">No runs were recorded in this window.</p> :
      <Tabs defaultValue={ALL_SOURCES}>
        <TabsList aria-label="Source" className="h-auto flex-wrap justify-start">
          {tabs.map(tab => <TabsTrigger key={tab.source} value={tab.source} aria-label={`${tab.source === ALL_SOURCES ? "All sources" : sourceIdentity(tab.source).label}: ${tab.problemDays} ${tab.problemDays === 1 ? "day" : "days"} with errors`}>
            {tab.source === ALL_SOURCES ? null : <SourceTile source={tab.source} />}
            {tab.source === ALL_SOURCES ? "All sources" : sourceIdentity(tab.source).label}
            <span aria-hidden="true" className={tab.problemDays ? "rounded-full bg-destructive-soft px-1.5 text-2xs font-semibold tabular-nums text-destructive" : "text-2xs tabular-nums text-muted-foreground"}>{tab.problemDays}</span>
          </TabsTrigger>)}
        </TabsList>
        {tabs.map(tab => <TabsContent key={tab.source} value={tab.source} className="mt-4">
          <DayCoverageHeatmap coverage={tab.coverage} />
        </TabsContent>)}
      </Tabs>}
  </Card>;
}
