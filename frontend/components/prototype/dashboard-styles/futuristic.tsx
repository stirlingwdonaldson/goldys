"use client";

// PROTOTYPE · Variant D "Futuristic, light". Light take on the network-ops references:
// source nodes wired to metric rows with curved traces, letter-spaced mono labels,
// bracketed panels on a fine grid, a glowing multi-trace sales line and a floating
// anomaly card. Slight perspective tilt on the stage.
import Link from "next/link";
import type { DashboardData } from "./data";
import { smoothPath, splitMoney, titleCase } from "./data";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const TEAL = "#0ea5a4";
const ORANGE = "#f26b3a";
const INK = "#16202a";

const label = "font-mono text-[10px] uppercase tracking-[0.28em] text-[#5b6b78]";

export function Futuristic({ data }: { data: DashboardData }) {
  const { d, trend, sources, attention, topSellers, coverage } = data;
  const metrics = [
    { name: "Net sales", value: splitMoney(d?.latestSales.total)?.whole ?? "—", count: trend.length - coverage.known, href: "/sales" },
    { name: "Recorded wages", value: data.wages === undefined ? "LOCKED" : splitMoney(data.wages)?.whole ?? "—", count: 0, href: "/staff" },
    { name: "Covers today", value: d?.coversToday.covers == null ? "—" : formatNumber(d.coversToday.covers), count: d?.coversToday.noShows ?? 0, href: "/reservations" },
    { name: "Invoice purchases", value: splitMoney(d?.foodCost.purchases)?.whole ?? "—", count: d?.foodCost.notices.length ?? 0, href: "/invoices" },
    ...topSellers.slice(0, 3).map((t) => ({ name: titleCase(t.name), value: t.amount == null ? "—" : `$${formatNumber(t.amount)}`, count: t.conflict ? 1 : 0, href: "/products" })),
  ];
  const srcs = sources.slice(0, 4);
  return (
    <div
      className="-mx-4 -my-4 min-h-[calc(100vh-7rem)] overflow-hidden px-6 py-8 md:-mx-8 md:-my-7 md:px-10"
      style={{
        color: INK,
        background:
          "linear-gradient(rgba(22,32,42,0.045) 1px, transparent 1px) 0 0/32px 32px, linear-gradient(90deg, rgba(22,32,42,0.045) 1px, transparent 1px) 0 0/32px 32px, radial-gradient(ellipse at 70% 10%, #dff4f3 0%, transparent 55%), radial-gradient(ellipse at 10% 90%, #fde9df 0%, transparent 50%), #f2f5f7",
      }}
    >
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className={label}>Goldy&apos;s · operations grid</div>
          <h1 className="mt-1 text-3xl font-light tracking-[0.08em]">GOLDY&apos;S<span className="font-semibold"> OPS</span></h1>
        </div>
        <div className="flex gap-1 rounded-full border border-[#c9d4dc] bg-white/70 p-1 font-mono text-[11px] uppercase tracking-[0.2em]">
          <span className="flex items-center gap-2 rounded-full bg-[#16202a] px-4 py-1.5 text-white"><span className="size-1.5 rounded-full" style={{ background: TEAL, boxShadow: `0 0 8px ${TEAL}` }} />Overview</span>
          <Link href="/data-health" className="px-4 py-1.5 text-[#5b6b78]">Data health</Link>
        </div>
      </div>

      <div className="[perspective:1800px]">
        <div className="grid grid-cols-[minmax(260px,1fr)_120px_minmax(320px,1.4fr)_minmax(260px,1fr)] gap-0 [transform:rotateX(8deg)_rotateY(-6deg)] [transform-origin:50%_0]">
          {/* Sources */}
          <div className="grid content-start gap-3">
            <div className={label}>Data sources</div>
            {srcs.map((s) => <SourceNode key={s.key} s={s} />)}
          </div>

          {/* Traces */}
          <Traces from={srcs.length} to={metrics.length} />

          {/* Metrics */}
          <div className="grid content-start gap-2">
            <div className={label}>Signals</div>
            {metrics.map((m, i) => (
              <Link key={m.name} href={m.href} className={cn("flex items-center justify-between rounded-xl border border-[#d3dde4] bg-white/80 px-4 py-2.5 shadow-[0_4px_18px_-10px_rgba(14,165,164,0.5)] backdrop-blur", i === 0 && "border-[#9fdcd9] bg-[#e9f8f7]")} style={{ marginLeft: i * 10 }}>
                <span>
                  <span className="block text-sm">{m.name}</span>
                  <span className="font-mono text-[11px] tracking-wider text-[#5b6b78]">{m.value}</span>
                </span>
                <span className="flex items-center gap-3">
                  <Meter n={6} lit={Math.max(1, 6 - m.count)} />
                  {m.count ? <span className="flex items-center gap-1 rounded-md bg-[#16202a] px-1.5 py-0.5 font-mono text-[11px] text-white"><span className="size-1.5 rounded-full" style={{ background: ORANGE }} />{m.count}</span> : null}
                </span>
              </Link>
            ))}
          </div>

          {/* Anomaly card */}
          <div className="relative pl-6">
            <div className="rounded-2xl border border-[#d3dde4] bg-white/85 p-5 shadow-[0_30px_60px_-30px_rgba(242,107,58,0.55)] backdrop-blur">
              <div className="flex items-start justify-between">
                <div className={cn(label, "text-[#16202a]")}>Anomaly<br />detection</div>
                <span className="font-mono text-lg leading-none" style={{ color: ORANGE }}>↗</span>
              </div>
              <Bar name="Ingestion completeness" value={d?.summary.ingestionCompleteness ?? null} unit="%" color={TEAL} />
              <Bar name="Days resolved" value={coverage.total ? Math.round((coverage.known / coverage.total) * 100) : null} unit="%" color={ORANGE} />
              <div className="mt-4 flex items-center justify-between text-sm"><span className="text-[#5b6b78]">Time to detect failure</span><span className="rounded-md bg-[#eef2f5] px-2 py-0.5 font-mono text-xs">{d?.summary.timeToDetectFailure ?? "—"}</span></div>
              <div className="mt-2 flex items-center justify-between text-sm"><span className="text-[#5b6b78]">Open decisions</span><span className="flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs text-white" style={{ background: ORANGE }}>● {attention.length}</span></div>
              <ul className="mt-4 grid gap-1.5 border-t border-[#e3e9ee] pt-3 text-xs text-[#5b6b78]">
                {attention.slice(0, 3).map((a) => <li key={a.id} className="truncate"><Link href={a.href} className="hover:text-[#16202a]">› {a.title}</Link></li>)}
              </ul>
            </div>
          </div>
        </div>

        {/* Trace chart */}
        <div className="mt-10 [transform:rotateX(14deg)] [transform-origin:50%_100%]">
          <TraceChart trend={trend} />
        </div>
      </div>
    </div>
  );
}

function SourceNode({ s }: { s: DashboardData["sources"][number] }) {
  const ok = s.status === "success";
  return (
    <div className="relative rounded-2xl border border-[#d3dde4] bg-white/80 p-4 shadow-[0_10px_30px_-18px_rgba(22,32,42,0.4)] backdrop-blur">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[15px]">{s.name}</div>
          <div className="font-mono text-[10px] tracking-wider text-[#5b6b78]">{s.lastRunAt ? new Date(s.lastRunAt).toLocaleString("en-AU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "NO RUN"}</div>
        </div>
        <div className="flex h-5 items-end gap-[2px]">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="w-[3px] rounded-full" style={{ height: `${40 + ((i * 37) % 60)}%`, background: ok ? (i < 9 ? TEAL : "#b9e7e5") : i < 5 ? ORANGE : i < 9 ? "#f6b23c" : "#cdd6dd" }} />
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
        <span className={ok ? "text-[#5b6b78]" : ""} style={ok ? undefined : { color: ORANGE }}>{ok ? "nominal" : s.status.replace(/_/g, " ")}</span>
        <span className="text-[#5b6b78]">{s.failures} fail</span>
      </div>
      <span className="absolute -right-1.5 top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-white" style={{ background: ok ? TEAL : ORANGE }} />
    </div>
  );
}

function Traces({ from, to }: { from: number; to: number }) {
  const h = 520;
  const ys = (n: number, top: number, gap: number) => Array.from({ length: n }, (_, i) => top + i * gap);
  const a = ys(from, 80, 112);
  const b = ys(to, 52, 58);
  return (
    <svg viewBox={`0 0 120 ${h}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
      {a.flatMap((y1, i) => b.map((y2, j) => (
        <path key={`${i}-${j}`} d={`M0,${y1} C60,${y1} 60,${y2} 120,${y2}`} fill="none" stroke={(i + j) % 3 === 0 ? TEAL : "#8fa3b1"} strokeOpacity={(i + j) % 3 === 0 ? 0.7 : 0.25} strokeWidth="1" />
      )))}
    </svg>
  );
}

function Meter({ n, lit }: { n: number; lit: number }) {
  return <span className="flex gap-[2px]">{Array.from({ length: n }, (_, i) => <span key={i} className="h-3 w-[3px] rounded-full" style={{ background: i < lit ? INK : "#cdd6dd" }} />)}</span>;
}

function Bar({ name, value, unit, color }: { name: string; value: number | null; unit: string; color: string }) {
  return (
    <div className="mt-4">
      <div className="flex justify-between text-sm"><span className="text-[#5b6b78]">{name}</span><span className="font-mono">{value ?? "—"}{value == null ? "" : unit}</span></div>
      <div className="mt-1.5 h-[3px] rounded-full bg-[#e3e9ee]"><div className="h-full rounded-full" style={{ width: `${value ?? 0}%`, background: `linear-gradient(90deg, ${color}, ${color}aa)`, boxShadow: `0 0 10px ${color}` }} /></div>
    </div>
  );
}

function TraceChart({ trend }: { trend: DashboardData["trend"] }) {
  const w = 1200, h = 200;
  const values = trend.map((p) => p.value);
  return (
    <div className="rounded-3xl border border-[#d3dde4] bg-white/60 p-6 backdrop-blur">
      <div className="flex items-baseline justify-between">
        <div className={cn(label, "text-[#16202a]")}>Net sales trace · {trend.length}d</div>
        <div className="flex gap-4 font-mono text-[10px] uppercase tracking-[0.2em] text-[#5b6b78]">
          <span className="flex items-center gap-1.5"><span className="size-2" style={{ background: `${ORANGE}33` }} />{trend.filter((p) => p.value == null).length} days without data</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h + 24}`} className="mt-2 w-full" aria-label="Net sales by day">
        <defs>
          <linearGradient id="fx-trace" x1="0" x2="1"><stop offset="0" stopColor={ORANGE} /><stop offset="0.45" stopColor="#f6b23c" /><stop offset="1" stopColor={TEAL} /></linearGradient>
          <filter id="fx-glow"><feGaussianBlur stdDeviation="4" /></filter>
        </defs>
        {[0, 1, 2, 3].map((k) => <line key={k} x1="0" x2={w} y1={8 + (k * (h - 16)) / 3} y2={8 + (k * (h - 16)) / 3} stroke="#d3dde4" strokeDasharray="2 6" />)}
        {trend.map((p, i) => p.value == null ? <rect key={p.date} x={8 + (i * (w - 16)) / Math.max(trend.length - 1, 1) - 14} y="0" width="28" height={h} fill={ORANGE} opacity="0.08" /> : null)}
        <path d={smoothPath(values, w, h)} stroke="url(#fx-trace)" strokeWidth="10" fill="none" filter="url(#fx-glow)" opacity="0.5" />
        {[-6, -3, 3, 6].map((dy) => <path key={dy} d={smoothPath(values, w, h)} transform={`translate(0 ${dy})`} stroke="url(#fx-trace)" strokeWidth="0.7" fill="none" opacity="0.35" />)}
        <path d={smoothPath(values, w, h)} stroke="url(#fx-trace)" strokeWidth="2" fill="none" />
        {trend.map((p, i) => <text key={p.date} x={8 + (i * (w - 16)) / Math.max(trend.length - 1, 1)} y={h + 20} textAnchor="middle" fill="#5b6b78" style={{ fontSize: 11, fontFamily: "var(--font-geist-mono)" }}>{p.date.slice(5).replace("-", "/")}</text>)}
      </svg>
    </div>
  );
}
