"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import { weeklyReportWorkbook } from "@/lib/weekly-report-export";
import type { WeeklyReportWeek } from "@/lib/api/types";
import type { StatDelta } from "@/components/data-display/stat-card";

/** Last completed week from the weekly report, with the week before for comparison. */
export function useLastWeek() {
  const api = useApi();
  const { demo } = useDemoMode();
  const [exportError, setExportError] = useState<string | null>(null);
  // Same query key shape as the weekly report page for its default 4 weeks, so the
  // report opens instantly after Home.
  const query = useQuery({
    queryKey: ["weeklyReport", undefined, 4, demo],
    queryFn: ({ signal }) => api.getWeeklyReport(undefined, 4, { signal }),
  });
  const report = query.error ? undefined : query.data;
  const week = report?.weeks.at(-1);
  const prior = report?.weeks.at(-2);

  function downloadExcel() {
    if (!report) return;
    setExportError(null);
    try {
      const blob = new Blob([weeklyReportWorkbook(report, demo)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${demo ? "DEMO-" : ""}Goldys-weekly-${report.from}-to-${report.to}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportError("Couldn't create the spreadsheet. Open the weekly report to try again.");
    }
  }

  return {
    loading: query.isPending,
    failed: !!query.error,
    week,
    prior,
    canDownload: !!report && !query.isFetching,
    downloadExcel,
    exportError,
  };
}

export function rowTotal(week: WeeklyReportWeek | undefined, id: string): number | null {
  const row = week?.rows.find((r) => r.id === id);
  return row && row.status !== "UNAVAILABLE" ? row.total : null;
}

/** "Up 8% on the week before", coloured by whether a rise is good. Null when either side is missing. */
export function weekDelta(now: number | null, before: number | null, riseIsGood: boolean): StatDelta | undefined {
  if (now == null || before == null || before === 0) return undefined;
  const change = (now - before) / Math.abs(before);
  const pct = Math.round(Math.abs(change) * 100);
  if (pct === 0) return { label: "Same as the week before", direction: "flat", tone: "neutral" };
  const up = change > 0;
  return {
    label: `${up ? "Up" : "Down"} ${pct}% on the week before`,
    direction: up ? "up" : "down",
    tone: up === riseIsGood ? "good" : "bad",
  };
}

export function weekRange(week: WeeklyReportWeek | undefined): string {
  if (!week) return "Last week";
  const fmt = (iso: string, withMonth: boolean) => {
    const [y, m, d] = iso.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const day = `${date.toLocaleDateString("en-AU", { weekday: "short" })} ${d}`;
    return withMonth ? `${day} ${date.toLocaleDateString("en-AU", { month: "short" })}` : day;
  };
  const sameMonth = week.start.slice(0, 7) === week.end.slice(0, 7);
  return `${fmt(week.start, !sameMonth)} to ${fmt(week.end, true)}`;
}
