"use client";

// PROTOTYPE · Variant E "Liquid glass". Apple-style refracting glass panels (see
// liquid-glass.tsx) in a bento grid over soft colour and crisp shapes the glass can
// bend. The floating toolbar is liquid-glass-react; it toggles clear vs frosted.
import { createContext, useContext, useState } from "react";
import Link from "next/link";
import LiquidGlass from "liquid-glass-react";
import { ArrowUpRight, CalendarDays, Droplets, Receipt, Star, Users } from "lucide-react";
import type { DashboardData } from "./data";
import { dayNum, linePath, longDate, splitMoney, titleCase, weekday } from "./data";
import { LiquidPanel } from "./liquid-glass";
import { formatNumber } from "@/lib/format";
import { sourceIdentity } from "@/lib/sources";
import { cn } from "@/lib/utils";

const TEXT = "#1d2233";
const SUB = "#5a6078";
const GOLD = "#e39b16";
const TEAL = "#14a89c";
const VIOLET = "#7c6cf2";
const CORAL = "#f2626b";

type Look = "clear" | "frosted";
const LOOK: Record<Look, { frost: number; tint: string; refraction: number }> = {
  clear: { frost: 1.5, tint: "rgba(255,255,255,0.10)", refraction: 60 },
  frosted: { frost: 14, tint: "rgba(255,255,255,0.42)", refraction: 40 },
};

const LookContext = createContext<Look>("frosted");
function P(props: { children: React.ReactNode; className?: string; radius?: number }) {
  return <LiquidPanel {...LOOK[useContext(LookContext)]} {...props} />;
}

export function Glass({ data }: { data: DashboardData }) {
  const [look, setLook] = useState<Look>("frosted");
  const { d, trend, coverage, attention, topSellers, sources } = data;
  const lead = splitMoney(d?.latestSales.total);
  const healthy = sources.filter((s) => s.status === "success").length;

  return (
    <LookContext.Provider value={look}>
    <div className="relative -mx-4 -my-4 min-h-[calc(100vh-7rem)] overflow-hidden px-6 pb-40 pt-8 md:-mx-8 md:-my-7 md:px-10 md:pt-10" style={{ color: TEXT, background: "#edf0f7" }}>
      <Backdrop />

      <div className="relative">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <div className="text-sm" style={{ color: SUB }}>{longDate(d?.latestSales.date)}</div>
            <h1 className="text-[2.75rem] font-semibold tracking-[-0.03em]">Good morning, Goldy&apos;s</h1>
          </div>
          <P className="px-4 py-2" radius={999}>
            <span className="flex items-center gap-2 text-sm font-medium"><span className="size-2 rounded-full" style={{ background: healthy === sources.length ? "#22c55e" : "#f97316", boxShadow: "0 0 8px currentColor" }} />{healthy}/{sources.length} sources healthy</span>
          </P>
        </div>

        <div className="grid grid-cols-12 gap-5">
          {/* Hero */}
          <P className="col-span-12 p-7 xl:col-span-8">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-sm font-medium" style={{ color: SUB }}>Net sales · ex GST · latest day</div>
                <div className="mt-2 text-6xl font-semibold tabular-nums tracking-tight">{lead ? <>{lead.whole}<span className="text-3xl" style={{ color: SUB }}>{lead.cents}</span></> : "—"}</div>
              </div>
              <Chip><span className="h-3 border-l border-dashed border-orange-500" />{coverage.total - coverage.known} days without data · {coverage.known}/{coverage.total} resolved</Chip>
            </div>
            <AreaChart trend={trend} />
          </P>

          {/* Activity rings */}
          <P className="col-span-12 p-6 md:col-span-6 xl:col-span-4">
            <div className="font-semibold">Today at a glance</div>
            <div className="mt-4 flex items-center gap-6">
              <Rings rings={[
                { v: data.reservation ? data.reservation.attended / Math.max(data.reservation.bookings, 1) : null, c: CORAL },
                { v: data.reviews ? data.reviews.wouldRecommendPct / 100 : null, c: TEAL },
                { v: d?.summary.ingestionCompleteness == null ? null : d.summary.ingestionCompleteness / 100, c: VIOLET },
              ]} />
              <div className="grid gap-3 text-sm">
                <RingLegend c={CORAL} label="Bookings attended" v={data.reservation ? `${data.reservation.attended}/${data.reservation.bookings}` : "—"} />
                <RingLegend c={TEAL} label="Would recommend" v={data.reviews ? `${data.reviews.wouldRecommendPct.toFixed(0)}%` : "—"} />
                <RingLegend c={VIOLET} label="Data ingested" v={d?.summary.ingestionCompleteness == null ? "—" : `${d.summary.ingestionCompleteness}%`} />
              </div>
            </div>
          </P>

          {/* KPI tiles */}
          <div className="col-span-12 grid grid-cols-2 gap-5 md:col-span-6 xl:col-span-4">
            <Kpi icon={CalendarDays} label="Covers today" value={d?.coversToday.covers == null ? "—" : formatNumber(d.coversToday.covers)} sub={`${d?.coversToday.bookings ?? "—"} bookings`} />
            <Kpi icon={Users} label="Wages" value={data.wages === undefined ? "Owner only" : splitMoney(data.wages)?.whole ?? "—"} sub="Tanda, excl. super" />
            <Kpi icon={Receipt} label="Purchases" value={splitMoney(d?.foodCost.purchases)?.whole ?? "—"} sub="Invoices, not COGS" />
            <Kpi icon={Droplets} label="Waste" value={splitMoney(data.wastage.total)?.whole ?? "—"} sub={`${data.wastage.unpriced} lines unpriced`} />
          </div>

          {/* Covers */}
          <P className="col-span-12 p-6 xl:col-span-8">
            <div className="flex items-baseline justify-between"><span className="font-semibold">Covers by day</span><span className="text-sm" style={{ color: SUB }}>OpenTable</span></div>
            <CapsuleBars covers={data.covers} />
          </P>

          {/* Sellers */}
          <P className="col-span-12 p-6 lg:col-span-6">
            <div className="flex items-center justify-between"><span className="font-semibold">Top sellers</span><Link href="/products" className="text-sm" style={{ color: SUB }}>See all</Link></div>
            <ul className="mt-4 grid gap-2">
              {topSellers.slice(0, 5).map((t, i) => {
                const max = topSellers[0]?.amount ?? 1;
                return (
                  <li key={t.name} className="relative overflow-hidden rounded-2xl border border-white/60 bg-white/30 px-4 py-2.5">
                    <div className="absolute inset-y-0 left-0 rounded-2xl bg-gradient-to-r from-[#ffd36b]/70 to-[#7fe0d6]/50" style={{ width: `${t.amount == null ? 0 : (t.amount / (max || 1)) * 100}%` }} />
                    <div className="relative flex items-center justify-between text-sm">
                      <span><span className="mr-3 tabular-nums" style={{ color: SUB }}>{i + 1}</span>{titleCase(t.name)}{t.conflict ? <span className="ml-2 rounded-full bg-orange-100/80 px-2 text-xs text-orange-700">disputed</span> : null}</span>
                      <span className="font-medium tabular-nums">{t.amount == null ? "—" : `$${formatNumber(t.amount)}`}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </P>

          {/* Attention */}
          <P className="col-span-12 p-6 lg:col-span-6">
            <div className="flex items-center justify-between"><span className="font-semibold">Needs attention</span><span className="rounded-full bg-orange-500/90 px-2.5 py-0.5 text-xs font-medium text-white">{attention.length}</span></div>
            <ul className="mt-4 grid gap-2">
              {attention.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <Link href={a.href} className="group flex items-center gap-3 rounded-2xl border border-white/60 bg-white/30 px-4 py-2.5 transition hover:bg-white/60">
                    <span className={cn("size-2 shrink-0 rounded-full", a.severity === "high" ? "bg-red-500" : a.severity === "medium" ? "bg-orange-400" : "bg-slate-400")} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{a.title}</span><span className="block truncate text-xs" style={{ color: SUB }}>{a.detail}</span></span>
                    <ArrowUpRight className="size-4" style={{ color: SUB }} />
                  </Link>
                </li>
              ))}
            </ul>
          </P>

          {/* Labour */}
          <P className="col-span-12 p-6 lg:col-span-7">
            <Labour data={data} />
          </P>

          {/* Reviews */}
          <P className="col-span-12 p-6 lg:col-span-5">
            <Reviews r={data.reviews} />
          </P>

          {/* Stock cover */}
          <P className="col-span-12 p-6 xl:col-span-7">
            <StockCover items={data.stock} />
          </P>

          {/* Wastage donut */}
          <P className="col-span-12 p-6 md:col-span-6 xl:col-span-5">
            <Wastage w={data.wastage} />
          </P>

          {/* Completeness */}
          <P className="col-span-12 p-6">
            <Completeness c={data.completeness} />
          </P>
        </div>
      </div>

      {/* Floating toolbar: liquid-glass-react */}
      <LiquidGlass
        displacementScale={60}
        blurAmount={0.08}
        saturation={160}
        aberrationIntensity={1.5}
        elasticity={0.25}
        cornerRadius={999}
        padding="6px"
        overLight
        style={{ position: "fixed", top: "calc(100% - 50px)", left: "calc(100% - 250px)", zIndex: 40 }}
      >
        <div className="flex items-center gap-1 text-sm" style={{ font: "500 14px/1 var(--font-geist-sans), system-ui", textShadow: "none" }}>
          {(["clear", "frosted"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setLook(k)} className={cn("rounded-full px-4 py-2 capitalize transition", look === k ? "bg-white/85 text-[#1d2233] shadow" : "text-[#1d2233]/70 hover:text-[#1d2233]")}>{k}</button>
          ))}
          <span className="whitespace-nowrap px-3 text-[#1d2233]/60">{trend[0] ? `${dayNum(trend[0].date)} ${new Date(trend[0].date).toLocaleDateString("en-AU", { month: "short" })} – ${dayNum(trend.at(-1)!.date)} ${new Date(trend.at(-1)!.date).toLocaleDateString("en-AU", { month: "short" })}` : ""}</span>
        </div>
      </LiquidGlass>
    </div>
    </LookContext.Provider>
  );
}

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {/* crisp shapes give the glass something to bend */}
      <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(115deg, transparent 0 44px, rgba(29,34,51,0.09) 44px 46px)" }} />
      {[
        { l: "-6%", t: "-4%", s: 560, c: "#ffd36b", o: 0.75 },
        { l: "68%", t: "2%", s: 620, c: "#7fe0d6", o: 0.7 },
        { l: "30%", t: "22%", s: 520, c: "#b9a6ff", o: 0.6 },
        { l: "-8%", t: "42%", s: 600, c: "#ff9fb2", o: 0.5 },
        { l: "62%", t: "48%", s: 640, c: "#ffd36b", o: 0.6 },
        { l: "20%", t: "70%", s: 640, c: "#7fe0d6", o: 0.6 },
        { l: "70%", t: "82%", s: 520, c: "#b9a6ff", o: 0.6 },
      ].map((b, i) => (
        <div key={i} className="absolute rounded-full blur-[90px]" style={{ left: b.l, top: b.t, width: b.s, height: b.s, background: b.c, opacity: b.o }} />
      ))}
      {[
        { l: "56%", t: "6%", s: 180, c: GOLD },
        { l: "8%", t: "30%", s: 120, c: TEAL },
        { l: "84%", t: "38%", s: 150, c: VIOLET },
        { l: "40%", t: "58%", s: 110, c: CORAL },
        { l: "6%", t: "78%", s: 170, c: GOLD },
      ].map((b, i) => (
        <div key={`o${i}`} className="absolute rounded-full" style={{ left: b.l, top: b.t, width: b.s, height: b.s, background: `radial-gradient(circle at 30% 30%, white, ${b.c} 55%, ${b.c})`, opacity: 0.85 }} />
      ))}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-2 rounded-full border border-white/80 bg-white/55 px-3 py-1 text-xs font-medium shadow-[inset_0_1px_0_white]">{children}</div>;
}

function Kpi({ icon: Icon, label, value, sub }: { icon: typeof Users; label: string; value: string; sub: string }) {
  return (
    <P className="flex flex-col justify-between p-5">
      <span className="grid size-9 place-items-center rounded-2xl border border-white/80 bg-white/55 shadow-[inset_0_1px_0_white]"><Icon className="size-4" /></span>
      <div className="mt-6">
        <div className="text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
        <div className="text-xs" style={{ color: SUB }}>{label} · {sub}</div>
      </div>
    </P>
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
        <linearGradient id="glass-line" x1="0" x2="1"><stop offset="0" stopColor={GOLD} /><stop offset="1" stopColor={TEAL} /></linearGradient>
      </defs>
      {segs.map((s, i) => <path key={i} d={s} fill="url(#glass-fill)" />)}
      <path d={path} fill="none" stroke="url(#glass-line)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => p.y == null
        ? <line key={i} x1={p.x} x2={p.x} y1={h - 40} y2={h} stroke="#f97316" strokeOpacity="0.6" strokeDasharray="3 4" />
        : <circle key={i} cx={p.x} cy={p.y} r="4" fill="white" stroke={TEAL} strokeWidth="2" />)}
      {pts.map((p, i) => <text key={`t${i}`} x={p.x} y={h + 20} textAnchor="middle" fill={SUB} style={{ fontSize: 11 }}>{dayNum(trend[i].date)}</text>)}
    </svg>
  );
}

function Rings({ rings }: { rings: { v: number | null; c: string }[] }) {
  return (
    <svg viewBox="0 0 160 160" className="size-40 shrink-0 -rotate-90">
      {rings.map((r, i) => {
        const radius = 68 - i * 20, c = 2 * Math.PI * radius;
        return (
          <g key={i}>
            <circle cx="80" cy="80" r={radius} fill="none" stroke={r.c} strokeOpacity="0.18" strokeWidth="15" />
            {r.v != null ? <circle cx="80" cy="80" r={radius} fill="none" stroke={r.c} strokeWidth="15" strokeLinecap="round" strokeDasharray={`${Math.min(r.v, 1) * c} ${c}`} style={{ filter: `drop-shadow(0 0 4px ${r.c}88)` }} /> : null}
          </g>
        );
      })}
    </svg>
  );
}

function RingLegend({ c, label, v }: { c: string; label: string; v: string }) {
  return <div><div className="flex items-center gap-2" style={{ color: SUB }}><span className="size-2.5 rounded-full" style={{ background: c }} />{label}</div><div className="pl-[18px] text-xl font-semibold tabular-nums">{v}</div></div>;
}

function CapsuleBars({ covers }: { covers: DashboardData["covers"] }) {
  const max = Math.max(...covers.map((c) => c.covers), 1);
  const best = covers.reduce<DashboardData["covers"][number] | null>((b, c) => (!b || c.covers > b.covers ? c : b), null);
  return (
    <div className="mt-6 flex h-48 items-end gap-3">
      {covers.map((c) => (
        <div key={c.date} className="flex flex-1 flex-col items-center gap-2">
          <span className="text-[11px] font-medium tabular-nums" style={{ color: c === best ? TEXT : SUB }}>{c.covers}</span>
          <div className="w-full rounded-full border border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_14px_-8px_rgba(29,34,51,0.35)]" style={{ height: `${(c.covers / max) * 140}px`, background: c === best ? `linear-gradient(180deg, #ffd36b, ${GOLD})` : "linear-gradient(180deg, rgba(255,255,255,0.75), rgba(127,224,214,0.55))" }} />
          <span className="text-[11px] tabular-nums" style={{ color: SUB }}>{weekday(c.date).slice(0, 2)} {dayNum(c.date)}</span>
        </div>
      ))}
    </div>
  );
}

function Labour({ data }: { data: DashboardData }) {
  const l = data.labour;
  if (data.wages === undefined) return <span style={{ color: SUB }}>Wage figures are visible to owners and managers only.</span>;
  const sched = l?.scheduledHours ?? null, actual = l?.actualHours ?? null;
  const max = Math.max(sched ?? 0, actual ?? 0, 1);
  return (
    <div>
      <div className="flex items-baseline justify-between"><span className="font-semibold">People &amp; wages</span><span className="text-sm" style={{ color: SUB }}>Tanda · excl. super</span></div>
      <div className="mt-4 grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <div>
          <div className="text-4xl font-semibold tabular-nums tracking-tight">{splitMoney(l?.labourCost)?.whole ?? "—"}<span className="text-xl" style={{ color: SUB }}>{splitMoney(l?.labourCost)?.cents}</span></div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Stat label="per cover" v={l?.labourCostPerCover == null ? "—" : `$${l.labourCostPerCover.toFixed(2)}`} />
            <Stat label="hours / cover" v={l?.hoursPerCover == null ? "—" : l.hoursPerCover.toFixed(2)} />
            <Stat label="FOH of sales" v={l?.fohLabourCostPercent == null ? "—" : `${(l.fohLabourCostPercent * 100).toFixed(1)}%`} />
            <Stat label="BOH of sales" v={l?.bohLabourCostPercent == null ? "—" : `${(l.bohLabourCostPercent * 100).toFixed(1)}%`} />
          </div>
        </div>
        <div className="grid content-center gap-4">
          {[{ k: "Rostered", v: sched, bg: "linear-gradient(90deg, rgba(255,255,255,0.9), rgba(185,166,255,0.7))" }, { k: "Worked", v: actual, bg: `linear-gradient(90deg, #ffd36b, ${GOLD})` }].map((b) => (
            <div key={b.k}>
              <div className="mb-1.5 flex justify-between text-sm"><span style={{ color: SUB }}>{b.k}</span><span className="font-medium tabular-nums">{b.v == null ? "—" : `${formatNumber(b.v, 1)} h`}</span></div>
              <div className="h-7 rounded-full border border-white/70 bg-white/25 p-1 shadow-[inset_0_1px_3px_rgba(29,34,51,0.12)]"><div className="h-full rounded-full shadow-[inset_0_1px_0_white]" style={{ width: `${((b.v ?? 0) / max) * 100}%`, background: b.bg }} /></div>
            </div>
          ))}
          {sched != null && actual != null ? <div className="text-sm" style={{ color: SUB }}><span className="font-semibold" style={{ color: TEXT }}>{actual > sched ? "+" : ""}{formatNumber(actual - sched, 1)} h</span> against the roster</div> : null}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, v }: { label: string; v: string }) {
  return <div className="rounded-2xl border border-white/60 bg-white/30 px-3 py-2"><div className="text-lg font-semibold tabular-nums">{v}</div><div className="text-xs" style={{ color: SUB }}>{label}</div></div>;
}

function Reviews({ r }: { r: DashboardData["reviews"] }) {
  if (!r || r.total === 0) return <span style={{ color: SUB }}>No reviews in this range.</span>;
  const parts = [{ k: "Positive", v: r.positive, c: TEAL }, { k: "Neutral", v: r.neutral, c: "#a3a9bd" }, { k: "Negative", v: r.negative, c: CORAL }];
  return (
    <div>
      <div className="font-semibold">Guest reviews</div>
      <div className="mt-4 flex items-end gap-4">
        <span className="text-6xl font-semibold tabular-nums tracking-tight">{r.averageRating.toFixed(1)}</span>
        <span className="mb-2 flex gap-0.5">{[1, 2, 3, 4, 5].map((s) => <Star key={s} className="size-5" style={{ color: GOLD, fill: s <= Math.round(r.averageRating) ? GOLD : "transparent" }} />)}</span>
        <span className="mb-2 text-sm" style={{ color: SUB }}>{r.total} reviews</span>
      </div>
      <div className="mt-5 flex h-9 gap-1 rounded-full border border-white/70 bg-white/25 p-1">
        {parts.map((p) => p.v ? <div key={p.k} className="grid place-items-center rounded-full text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]" style={{ flex: p.v, background: p.c }}>{p.v}</div> : null)}
      </div>
      <div className="mt-2 flex justify-between text-xs" style={{ color: SUB }}>{parts.map((p) => <span key={p.k}>{p.k}</span>)}</div>
      <div className="mt-4 text-sm" style={{ color: SUB }}><span className="text-2xl font-semibold" style={{ color: TEXT }}>{r.wouldRecommendPct.toFixed(0)}%</span> would recommend</div>
    </div>
  );
}

const STOCK: Record<string, { label: string; c: string }> = {
  OK: { label: "Covered", c: TEAL }, SHORTFALL: { label: "Short", c: CORAL }, SHORTFALL_OPEN_ORDER: { label: "On order", c: GOLD },
  NO_COUNT: { label: "No count", c: "#a3a9bd" }, NO_FORECAST: { label: "No forecast", c: "#a3a9bd" },
};

function StockCover({ items }: { items: DashboardData["stock"] }) {
  return (
    <div>
      <div className="flex items-baseline justify-between"><span className="font-semibold">Stock cover</span><span className="text-sm" style={{ color: SUB }}>next 7 days, expected on hand</span></div>
      <div className="mt-4 grid gap-2">
        {items.map((it) => {
          const s = STOCK[it.status] ?? { label: it.status, c: SUB };
          const max = Math.max(...it.days.map((d) => d.expectedOnHandPacks ?? 0), 1);
          return (
            <div key={it.stockCode} className="grid grid-cols-[1fr_8rem_4.5rem_6rem] items-center gap-4 rounded-2xl border border-white/60 bg-white/30 px-4 py-2">
              <div className="min-w-0"><div className="truncate text-sm font-medium">{it.description}</div><div className="truncate text-xs" style={{ color: SUB }}>{it.supplierName ?? "Unknown supplier"}</div></div>
              <div className="flex h-7 items-end gap-1">{it.days.slice(0, 7).map((d) => <span key={d.date} className="flex-1 rounded-full" style={{ height: d.expectedOnHandPacks == null ? 4 : `${Math.max(14, (d.expectedOnHandPacks / max) * 100)}%`, background: d.expectedOnHandPacks == null ? "#a3a9bd55" : d.shortfall ? CORAL : `${TEAL}cc` }} />)}</div>
              <div className="text-right text-sm font-semibold tabular-nums">{it.onHandTodayPacks == null ? "—" : formatNumber(it.onHandTodayPacks, 1)} <span className="text-xs font-normal" style={{ color: SUB }}>{it.packUnit === "l" ? "kegs" : "packs"}</span></div>
              <span className="justify-self-end rounded-full px-2.5 py-1 text-xs font-medium" style={{ background: `${s.c}22`, color: s.c, boxShadow: `inset 0 0 0 1px ${s.c}55` }}>{s.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Wastage({ w }: { w: DashboardData["wastage"] }) {
  const colours = [GOLD, TEAL, VIOLET, CORAL, "#60a5fa", "#a3a9bd"];
  const total = w.total || 1, r = 54, c = 2 * Math.PI * r;
  let off = 0;
  return (
    <div>
      <div className="flex items-baseline justify-between"><span className="font-semibold">Recorded waste</span><span className="text-sm" style={{ color: SUB }}>{w.unpriced} lines without a value</span></div>
      <div className="mt-4 flex items-center gap-6">
        <div className="relative size-40 shrink-0">
          <svg viewBox="0 0 140 140" className="size-full -rotate-90">
            <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="18" />
            {w.byReason.map((x, i) => {
              const len = (x.value / total) * c;
              const el = <circle key={x.reason} cx="70" cy="70" r={r} fill="none" stroke={x.reason === "No reason recorded" ? "#a3a9bd" : colours[i % colours.length]} strokeWidth="18" strokeDasharray={`${Math.max(len - 2, 0)} ${c}`} strokeDashoffset={-off} />;
              off += len;
              return el;
            })}
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center"><div><div className="text-xl font-semibold tabular-nums">{splitMoney(w.total)?.whole ?? "—"}</div><div className="text-[11px]" style={{ color: SUB }}>known value</div></div></div>
        </div>
        <ul className="grid flex-1 gap-1.5 text-sm">
          {w.byReason.map((x, i) => (
            <li key={x.reason} className="flex items-center justify-between gap-2"><span className={cn("flex items-center gap-2 truncate", x.reason === "No reason recorded" && "italic")}><span className="size-2.5 shrink-0 rounded-full" style={{ background: x.reason === "No reason recorded" ? "#a3a9bd" : colours[i % colours.length] }} />{x.reason}</span><span className="tabular-nums">${formatNumber(x.value, 2)}</span></li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const DAY: Record<string, { bg: string; label: string }> = {
  COMPLETE: { bg: `linear-gradient(135deg, #7fe0d6, ${TEAL})`, label: "Complete" },
  EMPTY: { bg: "rgba(255,255,255,0.7)", label: "Empty" },
  NEEDS_REVIEW: { bg: `linear-gradient(135deg, #ffd36b, ${GOLD})`, label: "Needs review" },
  FAILED: { bg: `linear-gradient(135deg, #ff9fb2, ${CORAL})`, label: "Failed" },
  MISSING: { bg: "repeating-linear-gradient(135deg, rgba(90,96,120,0.35) 0 2px, transparent 2px 5px)", label: "Missing" },
  IN_PROGRESS: { bg: `linear-gradient(135deg, #d8cfff, ${VIOLET})`, label: "In progress" },
  NOT_EXPECTED: { bg: "transparent", label: "Not expected" },
};

function Completeness({ c }: { c: DashboardData["completeness"] }) {
  if (!c) return <span style={{ color: SUB }}>Completeness unavailable.</span>;
  const dates = [...new Set(c.days.map((d) => d.date))].sort();
  const sources = [...new Set(c.days.map((d) => d.source))];
  return (
    <div>
      <div className="flex items-baseline justify-between"><span className="font-semibold">Source coverage by day</span>
        <span className="flex flex-wrap gap-3 text-xs" style={{ color: SUB }}>{Object.entries(DAY).map(([k, v]) => <span key={k} className="flex items-center gap-1.5"><span className="size-3 rounded-full border border-white/80" style={{ background: v.bg }} />{v.label}</span>)}</span>
      </div>
      <div className="mt-4 grid gap-2" style={{ gridTemplateColumns: `9rem repeat(${dates.length}, minmax(0,1fr))` }}>
        <span />
        {dates.map((d) => <span key={d} className="text-center text-[11px] tabular-nums" style={{ color: SUB }}>{dayNum(d)}</span>)}
        {sources.map((s) => (
          <Row key={s} label={sourceIdentity(s).label}>
            {dates.map((date) => {
              const day = c.days.find((x) => x.source === s && x.date === date);
              const st = DAY[day?.status ?? "MISSING"];
              return <span key={date} title={`${date}: ${day?.reason ?? "No record"}`} className={cn("mx-auto h-7 w-full max-w-10 rounded-full", day?.status === "NOT_EXPECTED" ? "border border-dashed border-[#5a6078]/30" : "border border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]")} style={{ background: st.bg }} />;
            })}
          </Row>
        ))}
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <><span className="self-center text-sm font-medium">{label}</span>{children}</>;
}
