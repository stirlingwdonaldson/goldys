"use client";

import { useUrlState } from "@/lib/url-state/hooks";
import { DownloadReport } from "./download-report";

export function PeriodDownloadReport() {
  const { period } = useUrlState();
  return <DownloadReport period={period} />;
}
