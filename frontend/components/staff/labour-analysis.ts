import type { LabourDay } from "@/lib/api/types";

export type Grain = "day" | "week" | "month";
export type LabourMeasure = "scheduledHours" | "actualHours" | "scheduledCost" | "actualCost";
export const measures: LabourMeasure[] = ["scheduledHours", "actualHours", "scheduledCost", "actualCost"];

/** Recorded subtotals preserve absent values; coverage is shown separately. */
export function recordedSum(rows: LabourDay[], measure: LabourMeasure): number | null {
  const values = rows.flatMap(row => row[measure] == null ? [] : [row[measure]]);
  return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
}

function bucket(date: string, grain: Grain): string {
  if (grain === "month") return date.slice(0, 7) + "-01";
  if (grain === "day") return date;
  const day = new Date(date + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day.toISOString().slice(0, 10);
}

export function labourBuckets(rows: LabourDay[], from: string, to: string, grain: Grain) {
  const groups = new Map<string, LabourDay[]>();
  // Include empty dates so a missing day never becomes a line connecting observations.
  const cursor = new Date(from + "T00:00:00Z");
  while (cursor.toISOString().slice(0, 10) <= to) {
    groups.set(bucket(cursor.toISOString().slice(0, 10), grain), []);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  for (const row of rows) {
    if (row.date >= from && row.date <= to) groups.get(bucket(row.date, grain))?.push(row);
  }
  return [...groups].map(([date, days]) => ({ date,
    scheduledHours: recordedSum(days, "scheduledHours"), actualHours: recordedSum(days, "actualHours"),
    scheduledCost: recordedSum(days, "scheduledCost"), actualCost: recordedSum(days, "actualCost"),
  }));
}

/** Compare only the same team-days; unmatched observations must not create a variance. */
export function rosterBridge(rows: LabourDay[]) {
  const paired = rows.filter(row => row.scheduledHours != null && row.actualHours != null);
  if (!paired.length) return { points: [], paired: 0, excluded: rows.length };
  const scheduled = recordedSum(paired, "scheduledHours")!;
  let running = scheduled;
  const points = [{ label: "Rostered", range: [0, scheduled], hours: scheduled }];
  for (const team of [...new Set(paired.map(row => row.department))].sort()) {
    const days = paired.filter(row => row.department === team);
    const delta = recordedSum(days, "actualHours")! - recordedSum(days, "scheduledHours")!;
    const next = running + delta;
    points.push({ label: team, range: [Math.min(running, next), Math.max(running, next)], hours: delta });
    running = next;
  }
  points.push({ label: "Worked", range: [0, running], hours: running });
  return { points, paired: paired.length, excluded: rows.length - paired.length };
}
