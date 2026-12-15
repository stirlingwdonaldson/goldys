"use client";

// PROTOTYPE · Variant B "Editorial, warm". Light take on the wind-turbine reference:
// big light display type, thin numerals with small decimals, a dark status card, an
// orange bar panel, hatched "fill" columns and a gauge, on a warm dotted stone ground.
import Link from "next/link";
import type { DashboardData } from "./use-dashboard-data";
import { dayNum, longDate, splitMoney, titleCase } from "./use-dashboard-data";
import { formatNumber } from "@/lib/format";
import { EditorialSections } from "./editorial-sections";
import { cn } from "@/lib/utils";

const ORANGE = "#f07a3a";
const TEAL = "#12b3ad";

export function EditorialDashboard({ data }: { data: DashboardData }) {
  const { d, trend, coverage, sources, attention, topSellers } = data;
  const latest = d?.latestSales;
  const completeness = d?.summary.ingestionCompleteness ?? null;
  return (
    <div
      className="-mx-4 -my-4 min-h-[calc(100vh-7rem)] px-6 py-8 text-[#26231f] md:-mx-8 md:-my-7 md:px-12 md:py-10"
      style={{
        background:
          "radial-gradient(circle at 1px 1px, rgba(38,35,31,0.09) 1px, transparent 0) 0 0/14px 14px, linear-gradient(160deg, #f3f1ed 0%, #ebe7e1 55%, #e4ddd3 100%)",
      }}
    >
      <div className="grid gap-10 xl:grid-cols-[1.15fr_1fr]">
        {/* Left: headline column */}
        <div className="flex flex-col">
          <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-[#7a7268]">
            <span className="inline-block size-2 rounded-full" style={{ background: ORANGE }} />
            Goldy&apos;s · {longDate(latest?.date)}
          </div>
          <h1 className="mt-6 max-w-[14ch] text-6xl font-light leading-[1.02] tracking-[-0.035em] 2xl:text-7xl">
            The week at the bar, in numbers.
          </h1>
          <p className="mt-6 max-w-[46ch] text-lg font-light leading-relaxed text-[#5d564e]">
            Resolved net sales across the last fortnight, what the sources reported and what still
            needs a decision before the weekly report goes out.
          </p>

          <StatusCard sources={sources} />

          <div className="mt-auto pt-14">
            <TickBar known={coverage.known} total={coverage.total} />
            <div className="mt-6 grid grid-cols-3 gap-6">
              <BigFigure label={`Net sales · ${latest?.date ? dayNum(latest.date) : "—"} ${latest?.date ? new Date(latest.date).toLocaleDateString("en-AU", { month: "short" }) : ""}`} money={latest?.total} />
              <BigFigure label="Days resolved" text={`${coverage.known}`} unit={`/ ${coverage.total}`} />
              <BigFigure label="Covers today" text={d?.coversToday.covers == null ? "—" : `${d.coversToday.covers}`} unit="pax" align="right" />
            </div>
          </div>
        </div>

        {/* Right: panels */}
        <div className="grid content-start gap-4">
          <SalesPanel trend={trend} />
          <SellersPanel items={topSellers.slice(0, 4)} />
          <div className="grid grid-cols-[1fr_1.35fr] gap-4">
            <div className="grid gap-4">
              <Tile label="Recorded wages" money={data.wages} note={data.wages === undefined ? "Owner only" : undefined} />
              <Tile label="Invoice purchases" money={d?.foodCost.purchases} />
            </div>
            <GaugeTile
              completeness={completeness}
              bookings={d?.coversToday.bookings ?? null}
              noShows={d?.coversToday.noShows ?? null}
              decisions={attention.length}
            />
          </div>
        </div>
      </div>
      <EditorialSections data={data} />
    </div>
  );
}

function StatusCard({ sources }: { sources: DashboardData["sources"] }) {
  const failing = sources.filter((s) => s.status !== "success").length;
  return (
    <div className="mt-10 max-w-md rounded-[28px] bg-[#232120] p-6 text-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.45)]">
      <div className="flex items-center justify-between">
        <span className="text-lg font-medium">Sources</span>
        <span className="rounded-full px-3 py-1 text-xs font-medium" style={{ background: failing ? ORANGE : TEAL }}>
          {failing ? `${failing} need attention` : "All running"}
        </span>
      </div>
      <dl className="mt-5 grid gap-3 text-sm">
        {sources.length === 0 ? <div className="text-white/60">Source status unavailable</div> : null}
        {sources.slice(0, 5).map((s) => (
          <div key={s.key} className="flex justify-between">
            <dt className="text-white/80">{s.name}</dt>
            <dd className={cn(s.status === "success" ? "text-white" : "text-[#ffb08a]")}>
              {s.status === "success" ? "Running" : titleCase(s.status.replace(/_/g, " "))}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function TickBar({ known, total }: { known: number; total: number }) {
  const ticks = 64;
  const lit = total ? Math.round((known / total) * ticks) : 0;
  return (
    <div className="flex h-9 items-stretch gap-[3px]" role="img" aria-label={`${known} of ${total} days resolved`}>
      {Array.from({ length: ticks }, (_, i) => (
        <span
          key={i}
          className="flex-1 rounded-full"
          style={{ background: i < lit ? ORANGE : "rgba(38,35,31,0.14)", opacity: i < lit ? 0.55 + (i / lit) * 0.45 : 1 }}
        />
      ))}
    </div>
  );
}

function BigFigure({ label, money, text, unit, align }: { label: string; money?: unknown; text?: string; unit?: string; align?: "right" }) {
  const m = money !== undefined ? splitMoney(money as number | null) : null;
  return (
    <div className={cn(align === "right" && "text-right")}>
      <div className="text-[2rem] font-light tabular-nums tracking-tight">
        {money !== undefined ? (m ? <>{m.whole}<span className="text-lg text-[#7a7268]">{m.cents}</span></> : "—") : <>{text}<span className="ml-1 text-lg text-[#7a7268]">{unit}</span></>}
      </div>
      <div className="mt-1 text-sm text-[#5d564e]">{label}</div>
    </div>
  );
}

function SalesPanel({ trend }: { trend: DashboardData["trend"] }) {
  const max = Math.max(...trend.map((p) => p.value ?? 0), 1);
  return (
    <div className="rounded-[28px] p-6 text-white shadow-[0_24px_60px_-24px_rgba(240,122,58,0.8)]" style={{ background: `linear-gradient(135deg, #f59a5e, ${ORANGE} 55%, #e8682a)` }}>
      <div className="flex items-center justify-between">
        <span className="text-lg font-medium">Net sales · ex GST</span>
        <span className="flex items-center gap-4 text-sm text-white/85">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-white" />Resolved</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full border border-white" />Unavailable</span>
        </span>
      </div>
      <div className="mt-6 flex h-36 items-end gap-2">
        {trend.map((p) => (
          <div key={p.date} className="flex flex-1 flex-col items-center gap-2">
            <div className="relative flex h-28 w-full items-end justify-center">
              {p.value == null ? (
                <span className="h-6 w-[3px] rounded-full border border-dashed border-white/80" title="Unavailable" />
              ) : (
                <span className="w-[3px] rounded-full bg-white" style={{ height: `${Math.max(6, (p.value / max) * 100)}%` }} title={`$${formatNumber(p.value)}`} />
              )}
            </div>
            <span className="text-[11px] tabular-nums text-white/80">{dayNum(p.date)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SellersPanel({ items }: { items: DashboardData["topSellers"] }) {
  const max = Math.max(...items.map((i) => i.amount ?? 0), 1);
  return (
    <div className="rounded-[28px] border border-white/60 bg-white/35 p-6 backdrop-blur-xs">
      <div className="flex items-baseline justify-between">
        <span className="text-lg font-medium">Top sellers</span>
        <Link href="/products" className="text-sm text-[#7a7268] hover:text-[#26231f]">All products →</Link>
      </div>
      <div className="mt-5 grid grid-cols-4 gap-3">
        {items.map((it, i) => {
          const pct = it.amount == null ? 0 : (it.amount / max) * 100;
          return (
            <div key={it.name} className="flex flex-col items-center gap-2">
              <span className="text-xs tabular-nums text-[#5d564e]">{it.amount == null ? "—" : `$${formatNumber(it.amount)}`}</span>
              <div className="flex h-36 w-full flex-col overflow-hidden rounded-lg">
                <div className="flex-1" style={{ background: "repeating-linear-gradient(135deg, #9a948c 0 2px, #b2aca4 2px 5px)" }} />
                <div style={{ height: `${pct}%`, background: `linear-gradient(180deg, ${i % 3 === 1 ? ORANGE : TEAL}, ${i % 3 === 1 ? "#b9551f" : "#0a6f6b"})` }} />
              </div>
              <span className="line-clamp-1 text-center text-xs text-[#5d564e]">{titleCase(it.name)}{it.conflict ? " *" : ""}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Tile({ label, money, note }: { label: string; money: unknown; note?: string }) {
  const m = splitMoney(money as number | null);
  return (
    <div className="rounded-[28px] bg-[#f4f2ee] p-6 shadow-[0_1px_0_rgba(255,255,255,0.8)_inset,0_12px_30px_-18px_rgba(0,0,0,0.35)]">
      <div className="text-[#5d564e]">{label}</div>
      <div className="mt-4 text-4xl font-light tabular-nums tracking-tight">
        {m ? <>{m.whole}<span className="text-xl">{m.cents}</span></> : <span className="text-[#9a948c]">—</span>}
      </div>
      {note || !m ? <div className="mt-1 text-xs text-[#9a948c]">{note ?? "Not available"}</div> : null}
    </div>
  );
}

function GaugeTile({ completeness, bookings, noShows, decisions }: { completeness: number | null; bookings: number | null; noShows: number | null; decisions: number }) {
  const pct = completeness == null ? 0 : Math.min(completeness / 100, 1);
  const r = 90, cx = 110, cy = 105;
  const arc = (p: number) => {
    const a = Math.PI * (1 - p);
    return `${cx + r * Math.cos(a)},${cy - r * Math.sin(a)}`;
  };
  return (
    <div className="flex flex-col rounded-[28px] bg-[#f4f2ee] p-6 shadow-[0_1px_0_rgba(255,255,255,0.8)_inset,0_12px_30px_-18px_rgba(0,0,0,0.35)]">
      <svg viewBox="0 0 220 120" className="mx-auto w-full max-w-[260px]">
        <path d={`M${arc(0)} A${r},${r} 0 0 1 ${arc(1)}`} fill="none" stroke="#dcd7d0" strokeWidth="16" strokeLinecap="round" />
        {completeness != null ? <path d={`M${arc(0)} A${r},${r} 0 0 1 ${arc(pct)}`} fill="none" stroke="url(#gauge)" strokeWidth="16" strokeLinecap="round" /> : null}
        <defs><linearGradient id="gauge" x1="0" x2="1"><stop offset="0" stopColor="#f6b23c" /><stop offset="1" stopColor={ORANGE} /></linearGradient></defs>
        <text x={cx} y={cy - 18} textAnchor="middle" className="fill-[#26231f]" style={{ fontSize: 40, fontWeight: 300 }}>{completeness ?? "—"}{completeness != null ? <tspan style={{ fontSize: 18 }}>%</tspan> : null}</text>
        <text x={cx} y={cy + 4} textAnchor="middle" className="fill-[#9a948c]" style={{ fontSize: 13 }}>ingestion complete</text>
      </svg>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div><div className="text-2xl font-light tabular-nums">{bookings ?? "—"}</div><div className="text-sm text-[#5d564e]">Bookings · {noShows ?? "—"} no-shows</div></div>
        <div><div className="text-2xl font-light tabular-nums">{decisions}<span className="ml-1 text-sm" style={{ color: ORANGE }}>▲</span></div><div className="text-sm text-[#5d564e]">Need a decision</div></div>
      </div>
    </div>
  );
}
