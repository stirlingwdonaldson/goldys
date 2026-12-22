import type { CompletenessSourceDay } from "@/lib/api/types";

export function undelivered(day: CompletenessSourceDay): boolean {
  if (day.status === "MISSING") return true;
  if (day.status !== "FAILED") return false;
  return day.datasets ? day.datasets.some(dataset => dataset.missing) : true;
}
