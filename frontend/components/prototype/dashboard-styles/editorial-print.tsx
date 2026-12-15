"use client";

// PROTOTYPE · Variant C "Editorial, print". The dashboard as a morning paper: a
// masthead, a lead figure set in a display serif, ruled columns, a numbered sellers
// list with dot leaders and a corrections column for what still needs a decision.
import Link from "next/link";
import type { DashboardData } from "./data";
import { linePath, longDate, splitMoney, titleCase, weekday } from "./data";
import { formatAgo, formatNumber } from "@/lib/format";

// Loaded from Google Fonts at runtime so the prototype adds no build dependency.
const SERIF_HREF = "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap";
const serif = { className: "[font-family:'Instrument_Serif',Georgia,serif]" };
const INK = "#1c1a17";
const RED = "#b4442b";

export function EditorialPrint({ data }: { data: DashboardData }) {
  const { d, trend, coverage, sources, attention, topSellers } = data;
  const latest = d?.latestSales;
  const lead = splitMoney(latest?.total);
  const known = trend.filter((p) => p.value != null).map((p) => p.value as number);
  const best = trend.reduce<{ date: string; value: number } | null>((b, p) => (p.value != null && (!b || p.value > b.value) ? { date: p.date, value: p.value } : b), null);
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
  return (
    <div className="-mx-4 -my-4 min-h-[calc(100vh-7rem)] bg-[#faf7f0] px-6 py-8 md:-mx-8 md:-my-7 md:px-14 md:py-10" style={{ color: INK }}>
      <link rel="stylesheet" href={SERIF_HREF} precedence="default" />
      {/* Masthead */}
      <header className="border-b-[3px] pb-3" style={{ borderColor: INK }}>
        <div className="flex items-end justify-between text-xs uppercase tracking-[0.2em]">
          <span>Vol. 2 · No. {latest?.date ? latest.date.replace(/-/g, "").slice(2) : "—"}</span>
          <span>Resolved figures · ex GST</span>
        </div>
        <h1 className={`${serif.className} mt-2 text-center text-[5.5rem] leading-none tracking-[-0.02em]`}>The Goldy&apos;s Ledger</h1>
      </header>
      <div className="flex justify-between border-b py-2 text-xs uppercase tracking-[0.2em]" style={{ borderColor: INK }}>
        <span>{longDate(latest?.date)}</span>
        <span>{coverage.known} of {coverage.total} days resolved</span>
        <span>{attention.length} open decisions</span>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[2fr_1fr]">
        {/* Lead story */}
        <article>
          <div className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: RED }}>Trade</div>
          <h2 className={`${serif.className} mt-2 text-5xl leading-[1.05]`}>
            {lead ? <>Net sales close at {lead.whole}<span className="text-3xl">{lead.cents}</span></> : <>Latest day&apos;s sales are not yet resolved</>}
          </h2>
          <p className={`${serif.className} mt-3 text-xl italic text-[#57524a]`}>
            {best ? `The strongest day of the fortnight was ${weekday(best.date)} ${Number(best.date.slice(8))}, at $${formatNumber(best.value)}.` : "No resolved days in range."}
            {coverage.known < coverage.total ? ` ${coverage.total - coverage.known} day${coverage.total - coverage.known === 1 ? " remains" : "s remain"} unresolved and ${coverage.total - coverage.known === 1 ? "is" : "are"} left blank, not zero.` : ""}
          </p>

          <figure className="mt-6 border-y py-4" style={{ borderColor: INK }}>
            <InkChart trend={trend} avg={avg} />
            <figcaption className="mt-2 flex justify-between text-xs text-[#57524a]">
              <span>Fig. 1 — Net sales by day, last {trend.length} days. Gaps are unavailable days.</span>
              <span>Dashed: average of resolved days{avg ? `, $${formatNumber(avg)}` : ""}</span>
            </figcaption>
          </figure>

          <div className="mt-6 grid grid-cols-3 divide-x" style={{ borderColor: INK }}>
            <Figure label="Covers today" value={d?.coversToday.covers == null ? "—" : formatNumber(d.coversToday.covers)} note={`${d?.coversToday.bookings ?? "—"} bookings, ${d?.coversToday.noShows ?? "—"} no-shows`} />
            <Figure label="Recorded wages" value={data.wages === undefined ? "Owners only" : splitMoney(data.wages)?.whole ?? "—"} note="Tanda, excl. super" />
            <Figure label="Invoice purchases" value={splitMoney(d?.foodCost.purchases)?.whole ?? "—"} note="Not cost of goods" />
          </div>
        </article>

        {/* Side columns */}
        <aside className="grid content-start gap-8">
          <section>
            <ColumnHead>Best sellers</ColumnHead>
            <ol className="mt-3 grid gap-2.5">
              {topSellers.slice(0, 5).map((t, i) => (
                <li key={t.name} className="flex items-baseline gap-2">
                  <span className={`${serif.className} w-6 text-2xl`}>{i + 1}</span>
                  <span className="shrink-0">{titleCase(t.name)}{t.conflict ? <sup style={{ color: RED }}>†</sup> : null}</span>
                  <span className="mx-1 flex-1 translate-y-[-4px] border-b border-dotted" style={{ borderColor: "#8a847b" }} />
                  <span className="tabular-nums">{t.amount == null ? "—" : `$${formatNumber(t.amount)}`}</span>
                </li>
              ))}
            </ol>
            {topSellers.some((t) => t.conflict) ? <p className="mt-2 text-xs text-[#57524a]">† Sources disagree; figure under review.</p> : null}
          </section>

          <section>
            <ColumnHead>Corrections &amp; notices</ColumnHead>
            <ul className="mt-3 grid gap-3">
              {attention.slice(0, 4).map((a) => (
                <li key={a.id} className="border-b pb-3 text-sm leading-snug" style={{ borderColor: "#d8d2c6" }}>
                  <Link href={a.href} className="font-semibold hover:underline">{a.title}</Link>
                  <div className="text-[#57524a]">{a.detail}</div>
                </li>
              ))}
              {attention.length > 4 ? <li className="text-sm italic text-[#57524a]"><Link href="/my-work" className="hover:underline">Continued in My work, {attention.length - 4} more →</Link></li> : null}
            </ul>
          </section>

          <section>
            <ColumnHead>Wire</ColumnHead>
            <ul className="mt-3 grid gap-1.5 text-sm">
              {sources.slice(0, 5).map((s) => (
                <li key={s.key} className="flex justify-between">
                  <span>{s.name}</span>
                  <span className={s.status === "success" ? "text-[#57524a]" : "font-semibold"} style={s.status === "success" ? undefined : { color: RED }}>
                    {s.status === "success" ? (s.lastRunAt ? formatAgo(s.lastRunAt) : "ok") : s.status.replace(/_/g, " ")}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function ColumnHead({ children }: { children: React.ReactNode }) {
  return <h3 className="border-t-2 pt-2 text-xs font-semibold uppercase tracking-[0.2em]" style={{ borderColor: INK }}>{children}</h3>;
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="px-5 first:pl-0" style={{ borderColor: "#d8d2c6" }}>
      <div className="text-xs uppercase tracking-[0.18em] text-[#57524a]">{label}</div>
      <div className={`${serif.className} mt-1 text-4xl tabular-nums`}>{value}</div>
      <div className="text-xs text-[#57524a]">{note}</div>
    </div>
  );
}

function InkChart({ trend, avg }: { trend: DashboardData["trend"]; avg: number | null }) {
  const w = 800, h = 180;
  const { path, pts, max, min } = linePath(trend.map((p) => p.value), w, h, 10);
  const avgY = avg == null ? null : h - 10 - ((avg - min) / (max - min || 1)) * (h - 20);
  return (
    <svg viewBox={`0 0 ${w} ${h + 22}`} className="w-full">
      {avgY != null ? <line x1="0" x2={w} y1={avgY} y2={avgY} stroke="#8a847b" strokeDasharray="4 4" /> : null}
      <path d={path} fill="none" stroke={INK} strokeWidth="1.6" />
      {pts.map((p, i) => p.y == null
        ? <text key={i} x={p.x} y={h - 4} textAnchor="middle" fill={RED} style={{ fontSize: 14 }}>×</text>
        : <circle key={i} cx={p.x} cy={p.y} r="3" fill="#faf7f0" stroke={INK} strokeWidth="1.4" />)}
      {pts.map((p, i) => <text key={`l${i}`} x={p.x} y={h + 18} textAnchor="middle" fill="#57524a" style={{ fontSize: 11 }}>{Number(trend[i].date.slice(8))}</text>)}
    </svg>
  );
}
