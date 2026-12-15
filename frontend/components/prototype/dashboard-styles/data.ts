"use client";

// PROTOTYPE: shared data for the dashboard style variants. Same queries (and query
// keys) as the real Home page, so every variant shows the same demo/live figures.
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import { useCurrentUser } from "@/components/app-shell/current-user-provider";
import { useWorkQueue } from "@/components/my-work/use-work-queue";
import { connectorDisplayName } from "@/lib/sources";
import { toNumber, type Numeric } from "@/lib/format";

export function useDashboardData() {
  const api = useApi();
  const { user } = useCurrentUser();
  const dashboard = useQuery({ queryKey: ["getDashboardBootstrap"], queryFn: ({ signal }) => api.getDashboardBootstrap({ signal }) });
  const range = dashboard.data?.topSellers.coverage;
  const canSeeWages = ["OWNER", "MANAGER"].includes(user?.seniority?.trim().toUpperCase() ?? "");
  const labour = useQuery({
    queryKey: ["getLabourSummary", range?.from, range?.to],
    queryFn: ({ signal }) => api.getLabourSummary(range!.from, range!.to, { signal }),
    enabled: !!range && canSeeWages,
  });
  const connectors = useQuery({ queryKey: ["listConnectorStatuses"], queryFn: ({ signal }) => api.listConnectorStatuses({ signal }), staleTime: 30_000 });
  const queue = useWorkQueue();

  const d = dashboard.data;
  const trend = (d?.salesTrend.points ?? []).map((p) => ({ date: p.date, value: toNumber(p.total) }));
  const known = trend.filter((p) => p.value != null).length;
  return {
    loading: dashboard.isPending || (canSeeWages && !!range && labour.isPending),
    error: dashboard.error,
    d,
    trend,
    coverage: { known, total: trend.length },
    wages: canSeeWages ? toNumber(labour.data?.labourCost) : undefined,
    labour: labour.data,
    // One row per source; a source with several connectors shows its worst status.
    sources: Object.values(
      (connectors.data ?? []).reduce<Record<string, { key: string; name: string; source: string; status: string; failures: number; lastRunAt: string | null }>>((acc, c) => {
        const name = connectorDisplayName(c.source, c.connectorName);
        const prev = acc[name];
        if (!prev) acc[name] = { key: name, name, source: c.source, status: c.status, failures: c.failureCount, lastRunAt: c.lastRunAt };
        else {
          prev.failures += c.failureCount;
          if (prev.status === "success" && c.status !== "success") prev.status = c.status;
          if (c.lastRunAt && (!prev.lastRunAt || c.lastRunAt > prev.lastRunAt)) prev.lastRunAt = c.lastRunAt;
        }
        return acc;
      }, {}),
    ),
    attention: queue.data?.items ?? [],
    topSellers: (d?.topSellers.items ?? []).map((t) => ({ name: t.name, amount: toNumber(t.amount), qty: toNumber(t.quantitySold), conflict: t.hasConflict })),
  };
}

export type DashboardData = ReturnType<typeof useDashboardData>;

/** "$9,880" and ".28", or null when missing (render a dash, never 0). */
export function splitMoney(v: Numeric): { whole: string; cents: string } | null {
  const n = toNumber(v);
  if (n == null) return null;
  const [whole, cents = "00"] = n.toFixed(2).split(".");
  return { whole: `$${Number(whole).toLocaleString("en-AU")}`, cents: `.${cents}` };
}

export function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export const dayNum = (iso: string) => String(Number(iso.slice(8, 10)));
export const weekday = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-AU", { weekday: "short" });
};

export function longDate(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/** SVG path for a series with gaps (nulls break the line). */
export function linePath(values: (number | null)[], w: number, h: number, pad = 4) {
  const nums = values.filter((v): v is number => v != null);
  const max = Math.max(...nums, 1);
  const min = Math.min(...nums, 0);
  const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
  let path = "";
  let pen = false;
  const pts: { x: number; y: number | null }[] = [];
  values.forEach((v, i) => {
    const x = pad + i * step;
    if (v == null) { pen = false; pts.push({ x, y: null }); return; }
    const y = h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2);
    path += `${pen ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)} `;
    pen = true;
    pts.push({ x, y });
  });
  return { path: path.trim(), pts, max, min };
}

/** A smooth (Catmull-Rom) path; breaks at nulls so missing days are never bridged. */
export function smoothPath(values: (number | null)[], w: number, h: number, pad = 8) {
  const { pts } = linePath(values, w, h, pad);
  const runs: { x: number; y: number }[][] = [[]];
  for (const q of pts) {
    if (q.y == null) runs.push([]);
    else runs.at(-1)!.push({ x: q.x, y: q.y });
  }
  return runs
    .filter((p) => p.length > 0)
    .map((p) => {
      if (p.length === 1) return `M${p[0].x - 2},${p[0].y} L${p[0].x + 2},${p[0].y}`;
      let d = `M${p[0].x},${p[0].y}`;
      for (let i = 0; i < p.length - 1; i++) {
        const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2;
        d += ` C${p1.x + (p2.x - p0.x) / 6},${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6},${p2.y - (p3.y - p1.y) / 6} ${p2.x},${p2.y}`;
      }
      return d;
    })
    .join(" ");
}
