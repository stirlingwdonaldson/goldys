"use client";

// PROTOTYPE · Variant E "Glass". Frosted, translucent panels floating over soft
// gold / teal / lilac light, in a bento grid: hero sales card with an area chart,
// KPI glass pills, a sellers list and an attention stack.
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Receipt, Users, Wallet } from "lucide-react";
import type { DashboardData } from "./data";
import { dayNum, linePath, longDate, splitMoney, titleCase } from "./data";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const glass = "rounded-[28px] border border-white/70 bg-white/45 shadow-[0_8px_32px_rgba(31,38,64,0.10),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl backdrop-saturate-150";

export function Glass({ data }: { data: DashboardData }) {
  const { d, trend, coverage, attention, topSellers, sources } = data;
  const lead = splitMoney(d?.latestSales.total);
  return (
    <div className="relative -mx-4 -my-4 min-h-[calc(100vh-7rem)] overflow-hidden px-6 py-8 text-[#1d2233] md:-mx-8 md:-my-7 md:px-10 md:py-10" style={{ background: "#eef0f6" }}>
      {/* Light blobs */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-24 size-[520px] rounded-full bg-[#ffd36b] opacity-60 blur-[90px]" />
        <div className="absolute right-[-120px] top-20 size-[560px] rounded-full bg-[#7fe0d6] opacity-60 blur-[100px]" />
        <div className="absolute bottom-[-160px] left-1/3 size-[600px] rounded-full bg-[#b9a6ff] opacity-55 blur-[110px]" />
        <div className="absolute bottom-10 right-1/4 size-[280px] rounded-full bg-[#ff9fb2] opacity-40 blur-[80px]" />
      </div>

      <div className="relative">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <div className="text-sm text-[#5a6078]">{longDate(d?.latestSales.date)}</div>
            <h1 className="text-4xl font-semibold tracking-tight">Good morning, Goldy&apos;s</h1>
          </div>
          <div className={cn(glass, "flex items-center gap-2 rounded-full px-4 py-2 text-sm")}>
            <span className={cn("size-2 rounded-full", sources.every((s) => s.status === "success") ? "bg-emerald-500" : "bg-orange-500")} />
            {sources.filter((s) => s.status === "success").length}/{sources.length} sources healthy
          </div>
        </div>

        <div className="grid grid-cols-12 gap-5">
          {/* Hero */}
          <div className={cn(glass, "col-span-12 p-7 xl:col-span-8")}>
            <div className="flex items-start justify-between">
              <div>
                <div className="text-sm font-medium text-[#5a6078]">Net sales · ex GST · latest day</div>
                <div className="mt-2 text-6xl font-semibold tabular-nums tracking-tight">
                  {lead ? <>{lead.whole}<span className="text-3xl text-[#5a6078]">{lead.cents}</span></> : "—"}
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-white/80 bg-white/60 px-3 py-1 text-xs font-medium"><span className="h-3 border-l border-dashed border-orange-500" />{coverage.total - coverage.known} days without data · {coverage.known}/{coverage.total} resolved</div>
            </div>
            <AreaChart trend={trend} />
          </div>

          {/* KPI stack */}
          <div className="col-span-12 grid grid-cols-2 gap-5 xl:col-span-4">
            <Kpi icon={CalendarDays} label="Covers today" value={d?.coversToday.covers == null ? "—" : formatNumber(d.coversToday.covers)} sub={`${d?.coversToday.bookings ?? "—"} bookings`} />
            <Kpi icon={Users} label="Wages" value={data.wages === undefined ? "Owner only" : splitMoney(data.wages)?.whole ?? "—"} sub="Tanda" />
            <Kpi icon={Receipt} label="Purchases" value={splitMoney(d?.foodCost.purchases)?.whole ?? "—"} sub="Invoices, not COGS" />
            <Kpi icon={Wallet} label="Ingestion" value={d?.summary.ingestionCompleteness == null ? "—" : `${d.summary.ingestionCompleteness}%`} sub="complete" />
          </div>

          {/* Sellers */}
          <div className={cn(glass, "col-span-12 p-6 lg:col-span-6")}>
            <div className="flex items-center justify-between"><span className="font-semibold">Top sellers</span><Link href="/products" className="text-sm text-[#5a6078] hover:text-[#1d2233]">See all</Link></div>
            <ul className="mt-4 grid gap-2">
              {topSellers.slice(0, 5).map((t, i) => {
                const max = topSellers[0]?.amount ?? 1;
                return (
                  <li key={t.name} className="relative overflow-hidden rounded-2xl border border-white/60 bg-white/40 px-4 py-2.5">
                    <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#ffd36b]/60 to-[#7fe0d6]/40" style={{ width: `${t.amount == null ? 0 : (t.amount / (max || 1)) * 100}%` }} />
                    <div className="relative flex items-center justify-between text-sm">
                      <span><span className="mr-3 tabular-nums text-[#5a6078]">{i + 1}</span>{titleCase(t.name)}{t.conflict ? <span className="ml-2 rounded-full bg-orange-100 px-2 text-xs text-orange-700">disputed</span> : null}</span>
                      <span className="font-medium tabular-nums">{t.amount == null ? "—" : `$${formatNumber(t.amount)}`}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Attention */}
          <div className={cn(glass, "col-span-12 p-6 lg:col-span-6")}>
            <div className="flex items-center justify-between"><span className="font-semibold">Needs attention</span><span className="rounded-full bg-orange-500/90 px-2.5 py-0.5 text-xs font-medium text-white">{attention.length}</span></div>
            <ul className="mt-4 grid gap-2">
              {attention.slice(0, 4).map((a) => (
                <li key={a.id}>
                  <Link href={a.href} className="group flex items-center gap-3 rounded-2xl border border-white/60 bg-white/40 px-4 py-2.5 transition hover:bg-white/70">
                    <span className={cn("size-2 shrink-0 rounded-full", a.severity === "high" ? "bg-red-500" : a.severity === "medium" ? "bg-orange-400" : "bg-slate-400")} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{a.title}</span><span className="block truncate text-xs text-[#5a6078]">{a.detail}</span></span>
                    <ArrowUpRight className="size-4 text-[#5a6078] group-hover:text-[#1d2233]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub }: { icon: typeof Users; label: string; value: string; sub: string }) {
  return (
    <div className={cn(glass, "flex flex-col justify-between p-5")}>
      <span className="grid size-9 place-items-center rounded-2xl border border-white/80 bg-white/60"><Icon className="size-4" /></span>
      <div className="mt-6">
        <div className="text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
        <div className="text-xs text-[#5a6078]">{label} · {sub}</div>
      </div>
    </div>
  );
}

function AreaChart({ trend }: { trend: DashboardData["trend"] }) {
  const w = 900, h = 200;
  const { path, pts } = linePath(trend.map((p) => p.value), w, h, 12);
  const segs = path.split("M").filter(Boolean).map((seg) => {
    const coords = seg.trim().split(/ ?L/).map((c) => c.split(",").map(Number));
    return `M${coords[0][0]},${h} L${coords.map(([x, y]) => `${x},${y}`).join(" L")} L${coords.at(-1)![0]},${h} Z`;
  });
  return (
    <svg viewBox={`0 0 ${w} ${h + 26}`} className="mt-6 w-full">
      <defs>
        <linearGradient id="glass-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f5b83d" stopOpacity="0.55" /><stop offset="1" stopColor="#7fe0d6" stopOpacity="0.05" /></linearGradient>
        <linearGradient id="glass-line" x1="0" x2="1"><stop offset="0" stopColor="#e39b16" /><stop offset="1" stopColor="#14a89c" /></linearGradient>
      </defs>
      {segs.map((s, i) => <path key={i} d={s} fill="url(#glass-fill)" />)}
      <path d={path} fill="none" stroke="url(#glass-line)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => p.y == null
        ? <line key={i} x1={p.x} x2={p.x} y1={h - 40} y2={h} stroke="#f97316" strokeOpacity="0.6" strokeDasharray="3 4" />
        : <circle key={i} cx={p.x} cy={p.y} r="4" fill="white" stroke="#14a89c" strokeWidth="2" />)}
      {pts.map((p, i) => <text key={`t${i}`} x={p.x} y={h + 20} textAnchor="middle" fill="#5a6078" style={{ fontSize: 11 }}>{dayNum(trend[i].date)}</text>)}
    </svg>
  );
}
