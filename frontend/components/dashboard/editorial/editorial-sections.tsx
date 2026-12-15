"use client";

// PROTOTYPE · extra sections for Variant B "Editorial, warm": numbered editorial
// sections (floor, labour, guests, kitchen, data) using the same warm language.
import Link from "next/link";
import type { ReactNode } from "react";
import type { DashboardData } from "./use-dashboard-data";
import { dayNum, splitMoney, titleCase, weekday } from "./use-dashboard-data";
import { formatNumber } from "@/lib/format";
import { sourceIdentity } from "@/lib/sources";
import { cn } from "@/lib/utils";

const ORANGE = "#f07a3a";
const TEAL = "#12b3ad";
const INK = "#26231f";
const MUTED = "#7a7268";
const SOFT = "#5d564e";
const HATCH = "repeating-linear-gradient(135deg, #9a948c 0 2px, #b2aca4 2px 5px)";
const card = "rounded-[28px] bg-[#f4f2ee] p-6 shadow-[0_1px_0_rgba(255,255,255,0.8)_inset,0_12px_30px_-18px_rgba(0,0,0,0.35)]";

export function EditorialSections({ data }: { data: DashboardData }) {
  return (
    <div className="mt-16 grid gap-16">
      <Section n="02" title="On the floor" lede="Covers by day from OpenTable, and how today's book turned into people through the door.">
        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <CoversChart covers={data.covers} />
          <BookingFunnel r={data.reservation} />
        </div>
      </Section>

      <Section n="03" title="People & wages" lede="What the roster planned against what was worked, and where the wage spend landed.">
        <LabourRow data={data} />
      </Section>

      <div className="grid gap-16 xl:grid-cols-2">
        <Section n="04" title="Guests" lede="Ratings and sentiment from public reviews in the same fortnight.">
          <Reviews r={data.reviews} />
        </Section>
        <Section n="05" title="To decide" lede="Open questions holding figures back from the weekly report.">
          <Decisions items={data.attention} />
        </Section>
      </div>

      <Section n="06" title="Kitchen & cellar" lede="Recorded waste by reason, and how long the busiest stock lines will last on the current forecast.">
        <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
          <Wastage w={data.wastage} />
          <StockCover items={data.stock} asOf={data.stockAsOf} />
        </div>
      </Section>

      <Section n="07" title="The record" lede="Which source delivered for which day. Hatched means missing; orange needs a look.">
        <Completeness c={data.completeness} />
      </Section>
    </div>
  );
}

function Section({ n, title, lede, children }: { n: string; title: string; lede: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-6 grid items-end gap-4 border-t border-[#26231f]/15 pt-5 md:grid-cols-[auto_1fr_auto]">
        <span className="text-sm tabular-nums" style={{ color: ORANGE }}>{n}</span>
        <h2 className="whitespace-nowrap text-4xl font-light tracking-[-0.03em]">{title}</h2>
        <p className="max-w-[44ch] text-sm leading-relaxed" style={{ color: SOFT }}>{lede}</p>
      </div>
      {children}
    </section>
  );
}

function CoversChart({ covers }: { covers: DashboardData["covers"] }) {
  const max = Math.max(...covers.map((c) => c.covers), 1);
  const avg = covers.length ? covers.reduce((s, c) => s + c.covers, 0) / covers.length : null;
  const best = covers.reduce<DashboardData["covers"][number] | null>((b, c) => (!b || c.covers > b.covers ? c : b), null);
  return (
    <div className={card}>
      <div className="flex items-baseline justify-between">
        <div>
          <div style={{ color: SOFT }}>Covers by day</div>
          <div className="mt-2 text-5xl font-light tabular-nums tracking-tight">{avg == null ? "—" : formatNumber(avg)}<span className="ml-2 text-lg" style={{ color: MUTED }}>avg / day</span></div>
        </div>
        {best ? <div className="text-right text-sm" style={{ color: SOFT }}>Busiest<br /><span className="text-xl font-light" style={{ color: INK }}>{weekday(best.date)} {dayNum(best.date)} · {best.covers}</span></div> : null}
      </div>
      <div className="mt-6 flex h-44 items-end gap-2">
        {covers.map((c) => (
          <div key={c.date} className="flex flex-1 flex-col items-center gap-2">
            <span className="text-[11px] tabular-nums" style={{ color: MUTED }}>{c.covers}</span>
            <div className="w-full rounded-t-lg" style={{ height: `${(c.covers / max) * 120}px`, background: c === best ? `linear-gradient(180deg, #f59a5e, ${ORANGE})` : "linear-gradient(180deg, #4a4540, #2b2825)", opacity: c.hasConflict ? 0.5 : 1 }} />
            <span className="text-[11px] tabular-nums" style={{ color: MUTED }}>{dayNum(c.date)}</span>
          </div>
        ))}
        {covers.length === 0 ? <div style={{ color: MUTED }}>No covers recorded for this range.</div> : null}
      </div>
    </div>
  );
}

function BookingFunnel({ r }: { r: DashboardData["reservation"] }) {
  if (!r) return <div className={card}><div style={{ color: SOFT }}>Today&apos;s book</div><div className="mt-6 text-3xl font-light" style={{ color: MUTED }}>—</div><div className="text-sm" style={{ color: MUTED }}>No reservation summary.</div></div>;
  const parts = [
    { label: "Attended", v: r.attended, c: INK },
    { label: "Cancelled", v: r.cancelled, c: "#b2aca4" },
    { label: "No-shows", v: r.noShows, c: ORANGE },
  ];
  const total = parts.reduce((s, p) => s + p.v, 0) || 1;
  return (
    <div className={cn(card, "flex flex-col")}>
      <div style={{ color: SOFT }}>Today&apos;s book · {weekday(r.date)} {dayNum(r.date)}</div>
      <div className="mt-2 text-5xl font-light tabular-nums tracking-tight">{r.bookings}<span className="ml-2 text-lg" style={{ color: MUTED }}>bookings</span></div>
      <div className="mt-6 flex h-4 overflow-hidden rounded-full">
        {parts.map((p) => <span key={p.label} style={{ width: `${(p.v / total) * 100}%`, background: p.c }} />)}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        {parts.map((p) => (
          <div key={p.label}>
            <dd className="flex items-center gap-1.5 text-2xl font-light tabular-nums"><span className="size-2 rounded-full" style={{ background: p.c }} />{p.v}</dd>
            <dt className="text-xs" style={{ color: SOFT }}>{p.label}</dt>
          </div>
        ))}
      </dl>
      <div className="mt-auto grid grid-cols-3 gap-3 border-t border-[#26231f]/10 pt-4 text-sm">
        <Mini label="Walk-ins" value={`${r.walkIns}`} />
        <Mini label="Avg party" value={r.avgPartySize == null ? "—" : r.avgPartySize.toFixed(1)} />
        <Mini label="No-show rate" value={r.noShowRate == null ? "—" : `${(r.noShowRate * 100).toFixed(1)}%`} />
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return <div><div className="text-xl font-light tabular-nums">{value}</div><div className="text-xs" style={{ color: SOFT }}>{label}</div></div>;
}

function LabourRow({ data }: { data: DashboardData }) {
  const l = data.labour;
  if (data.wages === undefined) return <div className={card}><span style={{ color: MUTED }}>Wage figures are visible to owners and managers only.</span></div>;
  const m = splitMoney(l?.labourCost);
  const sched = l?.scheduledHours ?? null, actual = l?.actualHours ?? null;
  const maxH = Math.max(sched ?? 0, actual ?? 0, 1);
  const foh = l?.fohLabourCostPercent ?? null, boh = l?.bohLabourCostPercent ?? null;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-[28px] bg-[#232120] p-6 text-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.45)]">
        <div className="text-white/70">Recorded wages · Tanda</div>
        <div className="mt-4 text-5xl font-light tabular-nums tracking-tight">{m ? <>{m.whole}<span className="text-2xl text-white/60">{m.cents}</span></> : "—"}</div>
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
          <div><div className="text-2xl font-light tabular-nums">{l?.labourCostPerCover == null ? "—" : `$${l.labourCostPerCover.toFixed(2)}`}</div><div className="text-xs text-white/60">per cover</div></div>
          <div><div className="text-2xl font-light tabular-nums">{l?.hoursPerCover == null ? "—" : l.hoursPerCover.toFixed(2)}</div><div className="text-xs text-white/60">hours per cover</div></div>
        </div>
        <div className="mt-4 text-xs text-white/50">Excludes super and oncosts.</div>
      </div>

      <div className={card}>
        <div style={{ color: SOFT }}>Hours, rostered vs worked</div>
        <HoursBar label="Rostered" v={sched} max={maxH} color="#b2aca4" />
        <HoursBar label="Worked" v={actual} max={maxH} color={ORANGE} />
        <div className="mt-5 text-sm" style={{ color: SOFT }}>
          {sched != null && actual != null ? <><span className="text-2xl font-light tabular-nums" style={{ color: INK }}>{actual > sched ? "+" : ""}{formatNumber(actual - sched, 1)}</span> hours over the roster</> : "Variance unavailable"}
        </div>
      </div>

      <div className={cn(card, "flex items-center gap-6")}>
        <Ring parts={[{ v: foh, c: TEAL }, { v: boh, c: ORANGE }]} />
        <div className="grid gap-4">
          <Legend c={TEAL} label="Front of house" v={foh} />
          <Legend c={ORANGE} label="Back of house" v={boh} />
          <div className="text-xs" style={{ color: MUTED }}>Wages as a share of net sales.</div>
        </div>
      </div>
    </div>
  );
}

function HoursBar({ label, v, max, color }: { label: string; v: number | null; max: number; color: string }) {
  const ticks = 40;
  const lit = v == null ? 0 : Math.round((v / max) * ticks);
  return (
    <div className="mt-5">
      <div className="mb-2 flex justify-between text-sm"><span style={{ color: SOFT }}>{label}</span><span className="tabular-nums">{v == null ? "—" : `${formatNumber(v, 1)} h`}</span></div>
      <div className="flex h-6 gap-[3px]">{Array.from({ length: ticks }, (_, i) => <span key={i} className="flex-1 rounded-full" style={{ background: i < lit ? color : "rgba(38,35,31,0.1)" }} />)}</div>
    </div>
  );
}

function Ring({ parts }: { parts: { v: number | null; c: string }[] }) {
  const r = 52, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 140 140" className="size-36 shrink-0 -rotate-90">
      <circle cx="70" cy="70" r={r} fill="none" stroke="#dcd7d0" strokeWidth="16" />
      {parts.map((p, i) => {
        if (p.v == null) return null;
        const len = p.v * c;
        const el = <circle key={i} cx="70" cy="70" r={r} fill="none" stroke={p.c} strokeWidth="16" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} strokeLinecap="butt" />;
        offset += len;
        return el;
      })}
    </svg>
  );
}

function Legend({ c, label, v }: { c: string; label: string; v: number | null }) {
  return <div><div className="flex items-center gap-2 text-sm" style={{ color: SOFT }}><span className="size-2 rounded-full" style={{ background: c }} />{label}</div><div className="text-3xl font-light tabular-nums">{v == null ? "—" : `${(v * 100).toFixed(1)}%`}</div></div>;
}

function Reviews({ r }: { r: DashboardData["reviews"] }) {
  if (!r || r.total === 0) return <div className={card}><span style={{ color: MUTED }}>No reviews in this range.</span></div>;
  const parts = [
    { label: "Positive", v: r.positive, c: TEAL },
    { label: "Neutral", v: r.neutral, c: "#b2aca4" },
    { label: "Negative", v: r.negative, c: ORANGE },
  ];
  return (
    <div className={cn(card, "grid gap-6 md:grid-cols-[auto_1fr]")}>
      <div>
        <div className="text-7xl font-light tabular-nums tracking-tight">{r.averageRating.toFixed(1)}</div>
        <div className="mt-1 flex gap-1 text-xl">{[1, 2, 3, 4, 5].map((s) => <span key={s} style={{ color: s <= Math.round(r.averageRating) ? ORANGE : "#d3cdc5" }}>★</span>)}</div>
        <div className="mt-1 text-sm" style={{ color: SOFT }}>from {r.total} reviews</div>
      </div>
      <div className="flex flex-col justify-center gap-3">
        {parts.map((p) => (
          <div key={p.label} className="grid grid-cols-[5rem_1fr_2rem] items-center gap-3 text-sm">
            <span style={{ color: SOFT }}>{p.label}</span>
            <div className="h-3 overflow-hidden rounded-full bg-[#dcd7d0]"><div className="h-full rounded-full" style={{ width: `${(p.v / r.total) * 100}%`, background: p.c }} /></div>
            <span className="text-right tabular-nums">{p.v}</span>
          </div>
        ))}
        <div className="mt-2 text-sm" style={{ color: SOFT }}><span className="text-2xl font-light tabular-nums" style={{ color: INK }}>{r.wouldRecommendPct.toFixed(0)}%</span> would recommend</div>
      </div>
    </div>
  );
}

function Decisions({ items }: { items: DashboardData["attention"] }) {
  return (
    <div className="rounded-[28px] bg-[#232120] p-6 text-white">
      <ol className="grid gap-1">
        {items.slice(0, 5).map((a, i) => (
          <li key={a.id}>
            <Link href={a.href} className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-3 rounded-2xl px-2 py-2.5 hover:bg-white/5">
              <span className="text-2xl font-light tabular-nums text-white/40">{String(i + 1).padStart(2, "0")}</span>
              <span><span className="block">{a.title}</span><span className="block text-sm text-white/55">{a.detail}</span></span>
              <span className="rounded-full px-2.5 py-0.5 text-xs" style={{ background: a.severity === "high" ? ORANGE : "rgba(255,255,255,0.12)" }}>{a.severity === "high" ? "Urgent" : titleCase(a.severity)}</span>
            </Link>
          </li>
        ))}
      </ol>
      {items.length > 5 ? <Link href="/my-work" className="mt-3 block px-2 text-sm text-white/60 hover:text-white">{items.length - 5} more in My work →</Link> : null}
    </div>
  );
}

function Wastage({ w }: { w: DashboardData["wastage"] }) {
  const max = Math.max(...w.byReason.map((r) => r.value), 1);
  const m = splitMoney(w.total);
  return (
    <div className={card}>
      <div style={{ color: SOFT }}>Recorded waste</div>
      <div className="mt-2 text-5xl font-light tabular-nums tracking-tight">{m ? <>{m.whole}<span className="text-2xl" style={{ color: MUTED }}>{m.cents}</span></> : "—"}</div>
      <div className="text-xs" style={{ color: MUTED }}>Known value only{w.unpriced ? ` · ${w.unpriced} lines without a value` : ""}</div>
      <div className="mt-6 grid gap-3">
        {w.byReason.map((r) => (
          <div key={r.reason} className="grid grid-cols-[9rem_1fr_4rem] items-center gap-3 text-sm">
            <span className={cn("truncate", r.reason === "No reason recorded" && "italic")} style={{ color: SOFT }}>{r.reason}</span>
            <div className="h-5 overflow-hidden rounded-md" style={{ background: "rgba(38,35,31,0.08)" }}>
              <div className="h-full rounded-md" style={{ width: `${(r.value / max) * 100}%`, background: r.reason === "No reason recorded" ? HATCH : `linear-gradient(90deg, #f59a5e, ${ORANGE})` }} />
            </div>
            <span className="text-right tabular-nums">${formatNumber(r.value, 2)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const STOCK_LABEL: Record<string, { label: string; c: string }> = {
  OK: { label: "Covered", c: TEAL },
  SHORTFALL: { label: "Short", c: ORANGE },
  SHORTFALL_OPEN_ORDER: { label: "Short · on order", c: "#f6b23c" },
  NO_COUNT: { label: "No count", c: "#9a948c" },
  NO_FORECAST: { label: "No forecast", c: "#9a948c" },
};

function StockCover({ items, asOf }: { items: DashboardData["stock"]; asOf: string | null }) {
  return (
    <div className={card}>
      <div className="flex items-baseline justify-between"><span style={{ color: SOFT }}>Stock cover · next 7 days</span><span className="text-xs" style={{ color: MUTED }}>{asOf ? `as of ${weekday(asOf)} ${dayNum(asOf)}` : ""}</span></div>
      <div className="mt-4 divide-y divide-[#26231f]/10">
        {items.map((it) => {
          const s = STOCK_LABEL[it.status] ?? { label: it.status, c: MUTED };
          const max = Math.max(...it.days.map((d) => d.expectedOnHandPacks ?? 0), it.onHandTodayPacks ?? 0, 1);
          return (
            <div key={it.stockCode} className="grid grid-cols-[1fr_7rem_6rem_6.5rem] items-center gap-4 py-3">
              <div className="min-w-0"><div className="truncate">{it.description}</div><div className="truncate text-xs" style={{ color: MUTED }}>{it.supplierName ?? "Unknown supplier"}</div></div>
              <div className="flex h-8 items-end gap-[3px]" aria-label="Expected on hand by day">
                {it.days.slice(0, 7).map((d) => <span key={d.date} className="flex-1 rounded-sm" style={{ height: d.expectedOnHandPacks == null ? "4px" : `${Math.max(8, (d.expectedOnHandPacks / max) * 100)}%`, background: d.expectedOnHandPacks == null ? HATCH : d.shortfall ? ORANGE : "#4a4540" }} />)}
              </div>
              <div className="text-right"><span className="text-xl font-light tabular-nums">{it.onHandTodayPacks == null ? "—" : formatNumber(it.onHandTodayPacks, 1)}</span><span className="ml-1 text-xs" style={{ color: MUTED }}>{it.packUnit === "l" ? "kegs" : "packs"}</span></div>
              <span className="justify-self-end rounded-full px-2.5 py-1 text-xs text-white" style={{ background: s.c }}>{s.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const DAY_STYLE: Record<string, { bg: string; label: string }> = {
  COMPLETE: { bg: "#3a3632", label: "Complete" },
  EMPTY: { bg: "#c9c2b8", label: "Empty" },
  NEEDS_REVIEW: { bg: ORANGE, label: "Needs review" },
  FAILED: { bg: "#c2410c", label: "Failed" },
  MISSING: { bg: HATCH, label: "Missing" },
  IN_PROGRESS: { bg: "#f6b23c", label: "In progress" },
  NOT_EXPECTED: { bg: "transparent", label: "Not expected" },
};

function Completeness({ c }: { c: DashboardData["completeness"] }) {
  if (!c) return <div className={card}><span style={{ color: MUTED }}>Completeness unavailable.</span></div>;
  const dates = [...new Set(c.days.map((d) => d.date))].sort();
  const sources = [...new Set(c.days.map((d) => d.source))];
  return (
    <div className={card}>
      <div className="grid gap-2" style={{ gridTemplateColumns: `9rem repeat(${dates.length}, minmax(0,1fr))` }}>
        <span />
        {dates.map((d) => <span key={d} className="text-center text-[11px] tabular-nums" style={{ color: MUTED }}>{dayNum(d)}</span>)}
        {sources.map((s) => (
          <Row key={s} source={s} dates={dates} days={c.days} />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-4 text-xs" style={{ color: SOFT }}>
        {Object.entries(DAY_STYLE).map(([k, v]) => <span key={k} className="flex items-center gap-1.5"><span className="size-3 rounded-[4px] border border-[#26231f]/15" style={{ background: v.bg }} />{v.label}</span>)}
      </div>
    </div>
  );
}

function Row({ source, dates, days }: { source: string; dates: string[]; days: NonNullable<DashboardData["completeness"]>["days"] }) {
  return (
    <>
      <span className="self-center text-sm" style={{ color: SOFT }}>{sourceIdentity(source).label}</span>
      {dates.map((date) => {
        const day = days.find((d) => d.source === source && d.date === date);
        const st = DAY_STYLE[day?.status ?? "MISSING"];
        return <span key={date} title={`${source} ${date}: ${day?.reason ?? "No record"}`} className={cn("aspect-square rounded-[6px]", day?.status === "NOT_EXPECTED" && "border border-dashed border-[#26231f]/15")} style={{ background: st.bg }} />;
      })}
    </>
  );
}
