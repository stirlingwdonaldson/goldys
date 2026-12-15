import type { WeeklyReport } from "@/lib/api/types";
import { weeklyReportWorkbook } from "@/lib/weekly-report-export";

/** Saves the report snapshot as Excel. Shared by the weekly report page and the front page. Throws if the workbook can't be built. */
export function downloadWeeklyReport(report: WeeklyReport, demo: boolean): void {
  const blob = new Blob([weeklyReportWorkbook(report, demo)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${demo ? "DEMO-" : ""}Goldys-weekly-${report.from}-to-${report.to}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
