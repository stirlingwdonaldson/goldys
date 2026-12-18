import { categoricalSeries, type Series } from "@/components/charts/series";

export function mixSeries(tenders: readonly string[]): Series[] {
  const named = categoricalSeries(tenders.filter(name => name !== "Other"));
  return tenders.includes("Other") ? [...named, { key: "other", label: "Other", color: "var(--chart-5)", style: "solid" }] : named;
}
