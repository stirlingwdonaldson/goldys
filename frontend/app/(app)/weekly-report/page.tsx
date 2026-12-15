"use client";

import { ReportArchive } from "./report-archive";
import { TargetsEditor } from "./targets-editor";
import { FieldCatalogue, MissingFiguresCallout } from "./report-details";
import { DailyDetail, TargetComparison, WeekSalesChart, WeekSummary, WeeklyHistory } from "./report-sections";
import { ReportRange, WeekStepper } from "./report-period";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import { ApiError } from "@/lib/api/errors";
import { weeklyReportWorkbook } from "@/lib/weekly-report-export";
import { formatWeekRange } from "@/components/reports/weekly-figures";
import { PageHeader } from "@/components/layout/page-header";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActualObservationReportPanel } from "@/components/reports/actual-observation-report";

const VIEWS = [
  { value: "targets", label: "Targets" },
  { value: "weeks", label: "Week by week" },
  { value: "days", label: "Day by day" },
  { value: "range", label: "Any date range" },
];

export default function WeeklyReportPage() {
  return <Suspense fallback={<LoadingState rows={8} />}><WeeklyReportContent /></Suspense>;
}

function WeeklyReportContent() {
  const api = useApi();
  const { demo } = useDemoMode();
  const params = useSearchParams();
  const router = useRouter();
  const from = params.get("from") || undefined;
  const count = Number(params.get("weeks") ?? 4);
  const selected = params.get("week") ?? "";
  const [exportError, setExportError] = useState<string | null>(null);
  const query = useQuery({ queryKey: ["weeklyReport", from, count, demo], queryFn: ({ signal }) => api.getWeeklyReport(from, count, { signal }) });
  const update = (key: string, next: string) => {
    const search = new URLSearchParams(params.toString());
    if (next) search.set(key, next); else search.delete(key);
    router.replace(`/weekly-report?${search}`);
  };
  const report = query.error ? undefined : query.data;
  const venueToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const defaultFrom = new Date(`${venueToday}T00:00:00Z`);
  const weekCount = Number.isInteger(count) && count >= 1 && count <= 13 ? count : 4;
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - ((defaultFrom.getUTCDay() + 6) % 7) - weekCount * 7);
  const archiveFrom = from ?? report?.from ?? defaultFrom.toISOString().slice(0, 10);
  const week = report?.weeks.find(w => w.start === selected) ?? report?.weeks.at(-1);
  const previous = report && week ? report.weeks[report.weeks.indexOf(week) - 1] : undefined;
  const view = params.get("reportPanel") === "targets" ? "targets" : VIEWS.some(v => v.value === params.get("reportView")) ? params.get("reportView")! : "targets";

  function download() {
    if (!report) return;
    setExportError(null);
    try {
      const blob = new Blob([weeklyReportWorkbook(report, demo)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${demo ? "DEMO-" : ""}Goldys-weekly-${report.from}-to-${report.to}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportError("Couldn't create the spreadsheet. Try downloading again.");
    }
  }

  return <div className="flex min-w-0 flex-col gap-8">
    <PageHeader title="Weekly report" description="How the week went against the week before and its targets, ready to download for Excel."
      help={<p>Weeks run Monday to Sunday. The Excel holds every week you have chosen, from the same snapshot shown on this page. Refresh to pick up new source data.</p>}
      actions={<>
        {report ? <WeekStepper weeks={report.weeks} selected={week?.start} onSelect={start => update("week", start)} /> : null}
        <ReportRange from={archiveFrom} weeks={weekCount} onChange={update} />
        <Button variant="brand" onClick={download} disabled={!report || query.isFetching || !!query.error}><Download aria-hidden="true" />Download Excel</Button>
        <ReportArchive key={`${demo}:${archiveFrom}:${count}`} report={report} from={archiveFrom} weeks={count} disabled={query.isFetching || !!query.error}
          onRefresh={() => query.refetch()} refreshing={query.isFetching} />
      </>} />
    {exportError ? <p role="alert" className="text-sm text-destructive">{exportError}</p> : null}
    {query.isPending ? <LoadingState rows={8} /> : query.error instanceof ApiError && query.error.code === "NOT_PERMITTED" ? <PermissionDenied subject="the weekly report" message={query.error.message} /> : query.error ? <ErrorState title="Couldn't load weekly report" message={query.error.message} onRetry={() => query.refetch()} /> : report && week ? <>
      <MissingFiguresCallout week={week} />
      <div className="flex flex-col gap-4">
        <h2 className="text-2xl font-light tracking-tight tabular-nums" aria-live="polite">{formatWeekRange(week.start, week.end)}</h2>
        <WeekSummary week={week} previous={previous} />
      </div>
      <WeekSalesChart week={week} previous={previous} />
      <Tabs value={view} onValueChange={next => update("reportView", next === "targets" ? "" : next)} className="flex flex-col gap-4">
        <TabsList aria-label="Report detail" className="self-start">{VIEWS.map(v => <TabsTrigger key={v.value} value={v.value}>{v.label}</TabsTrigger>)}</TabsList>
        <TabsContent value="targets" className="m-0"><TargetComparison week={week} actions={<TargetsEditor key={`${demo}:${week.start}`} week={week} onSaved={() => query.refetch()} />} /></TabsContent>
        <TabsContent value="weeks" className="m-0"><WeeklyHistory report={report} week={week} onSelect={start => update("week", start)} /></TabsContent>
        <TabsContent value="days" className="m-0"><DailyDetail week={week} /></TabsContent>
        <TabsContent value="range" className="m-0"><ActualObservationReportPanel /></TabsContent>
      </Tabs>
      <FieldCatalogue key={week.start} week={week} />
      <p className="text-xs text-muted-foreground">
        {demo ? "Demo snapshot. " : ""}Generated {new Date(report.generatedAt).toLocaleString("en-AU", { timeZone: report.timezone, dateStyle: "medium", timeStyle: "short" })}, {report.timezone} time. The Excel holds all {report.weeks.length} weeks from {formatWeekRange(report.from, report.to)}. Missing figures are unavailable, not zero; wastage includes lines with no reason, and cash, stock variances and actual cost of goods need verified inputs.
      </p>
    </> : null}
    {query.error ? <ActualObservationReportPanel /> : null}
  </div>;
}
