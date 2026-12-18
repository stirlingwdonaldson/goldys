import { periodRange, rangeDays, weekOf, type Period } from "@/lib/url-state/period";

export const MAX_DOWNLOAD_WEEKS = 13;

export type ReportDownload = { from: string; weeks: number } | { unavailable: string };

export function reportDownload(period: Period): ReportDownload {
  const range = periodRange(period);
  const from = weekOf(range.start).start;
  const weeks = (rangeDays({ start: from, end: weekOf(range.end).start }) - 1) / 7 + 1;
  if (weeks > MAX_DOWNLOAD_WEEKS) {
    return { unavailable: `Reports cover up to ${MAX_DOWNLOAD_WEEKS} weeks and this period spans ${weeks}. Choose a shorter period to download.` };
  }
  return { from, weeks };
}
