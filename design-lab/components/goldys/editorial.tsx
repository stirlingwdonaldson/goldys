import type { ReactNode } from "react";
import { cx } from "@/utils/cx";

/* Goldy's editorial-warm composites. Plain markup on BoardUI tokens, so they
 * sit beside BoardUI components without a second design system. */

export const ORANGE = "#f07a3a";
export const TEAL = "#12b3ad";

export function Section({
  index,
  title,
  kicker,
  children,
}: {
  index: string;
  title: string;
  kicker?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-16">
      <header className="mb-6 flex items-end gap-4 border-b border-[#26231f]/15 pb-3">
        <span className="font-mono text-xs text-text-secondary">{index}</span>
        <h2 className="whitespace-nowrap text-3xl font-light tracking-tight text-text-primary">{title}</h2>
        {kicker ? <p className="ml-auto hidden max-w-md text-right text-sm text-text-secondary md:block">{kicker}</p> : null}
      </header>
      {children}
    </section>
  );
}

export function Panel({
  label,
  aside,
  dark = false,
  className,
  children,
}: {
  label?: string;
  aside?: ReactNode;
  dark?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "rounded-[28px] p-6",
        dark ? "bg-[#26231f] text-[#f4f2ee]" : "bg-white/80 ring-1 ring-[#26231f]/8",
        className,
      )}
    >
      {label || aside ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          {label ? (
            <span className={cx("text-xs uppercase tracking-[0.14em]", dark ? "text-[#b4aca1]" : "text-text-secondary")}>
              {label}
            </span>
          ) : null}
          {aside}
        </div>
      ) : null}
      {children}
    </div>
  );
}

/** A large figure split into whole and fractional parts. `null` reads as missing, never as zero. */
export function BigFigure({ value, unit, caption }: { value: number | null; unit?: string; caption: string }) {
  const [whole, frac] = value == null ? ["—", ""] : value.toLocaleString("en-AU", { maximumFractionDigits: 2 }).split(".");
  return (
    <div>
      <div className="flex items-baseline gap-1">
        {unit && value != null ? <span className="text-2xl font-light opacity-60">{unit}</span> : null}
        <span className="text-6xl font-extralight tracking-tight tabular-nums">{whole}</span>
        {frac ? <span className="text-2xl font-light opacity-60">.{frac}</span> : null}
      </div>
      <p className="mt-1 text-sm opacity-60">{caption}</p>
    </div>
  );
}

/** Row of ticks; filled ticks show the share done. */
export function TickBar({ done, total, color = ORANGE }: { done: number; total: number; color?: string }) {
  return (
    <div className="flex h-8 items-end gap-1.5" role="img" aria-label={`${done} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="flex-1 rounded-md"
          style={{ height: i < done ? "100%" : "55%", background: i < done ? color : "rgb(38 35 31 / 0.15)" }}
        />
      ))}
    </div>
  );
}

/** Columns with hatched remainder, the style of B's top-seller chart. */
export function HatchColumns({ items }: { items: { label: string; value: number | null }[] }) {
  const max = Math.max(...items.map((i) => i.value ?? 0), 1);
  return (
    <div className="flex h-44 items-end gap-3">
      {items.map((item) => (
        <div key={item.label} className="flex h-full min-w-0 flex-1 flex-col items-center gap-2">
          <span className="text-xs tabular-nums text-text-secondary">{item.value ?? "—"}</span>
          <div className="goldys-hatch relative w-full flex-1 overflow-hidden rounded-xl">
            {item.value != null ? (
              <div
                className="absolute inset-x-0 bottom-0 rounded-xl"
                style={{ height: `${(item.value / max) * 100}%`, background: ORANGE }}
              />
            ) : null}
          </div>
          <span className="w-full truncate text-center text-xs text-text-secondary">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Seven-day strip; each day is resolved, partial or missing. */
export function WeekStrip({ days }: { days: { day: string; date: number; state: "resolved" | "partial" | "missing" }[] }) {
  return (
    <div className="grid grid-cols-7 gap-2">
      {days.map((d) => (
        <div
          key={d.day}
          className={cx(
            "flex flex-col items-center gap-1 rounded-2xl py-3",
            d.state === "resolved" && "bg-[#26231f] text-[#f4f2ee]",
            d.state === "partial" && "bg-accent-100 text-accent-800",
            d.state === "missing" && "goldys-hatch text-text-secondary",
          )}
        >
          <span className="text-[11px] uppercase tracking-widest opacity-70">{d.day}</span>
          <span className="text-2xl font-light tabular-nums">{d.date}</span>
          <span className="text-[10px]">{d.state}</span>
        </div>
      ))}
    </div>
  );
}

/** Half-circle gauge. `null` shows the empty arc with a dash. */
export function Gauge({ value, label }: { value: number | null; label: string }) {
  const r = 70;
  const len = Math.PI * r;
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 180 100" className="w-full max-w-56" aria-label={`${label}: ${value == null ? "missing" : `${pct}%`}`}>
        <path d="M20 90 A70 70 0 0 1 160 90" fill="none" stroke="rgb(38 35 31 / 0.1)" strokeWidth="14" strokeLinecap="round" />
        {pct > 0 ? <path
          d="M20 90 A70 70 0 0 1 160 90"
          fill="none"
          stroke={TEAL}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * len} ${len}`}
        /> : null}
        <text x="90" y="82" textAnchor="middle" className="fill-[#26231f] text-[28px] font-extralight">
          {value == null ? "—" : `${pct}%`}
        </text>
      </svg>
      <span className="-mt-1 text-xs text-text-secondary">{label}</span>
    </div>
  );
}

/** Line in a numbered list; delta is shown as a signed pill. */
export function VarianceRow({
  n,
  label,
  detail,
  delta,
}: {
  n: number;
  label: string;
  detail: string;
  delta: number | null;
}) {
  return (
    <li className="flex items-center gap-4 border-b border-[#26231f]/10 py-3 last:border-0">
      <span className="font-mono text-xs text-text-tertiary">{String(n).padStart(2, "0")}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-text-primary">{label}</p>
        <p className="truncate text-xs text-text-secondary">{detail}</p>
      </div>
      <span
        className={cx(
          "rounded-full px-2.5 py-0.5 text-xs tabular-nums",
          delta == null && "goldys-hatch text-text-secondary",
          delta != null && delta >= 0 && "bg-[#12b3ad]/12 text-[#0d7f7b]",
          delta != null && delta < 0 && "bg-accent-100 text-accent-800",
        )}
      >
        {delta == null ? "no data" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)}%`}
      </span>
    </li>
  );
}

/** Small horizontal split bar (e.g. FOH vs BOH). */
export function SplitBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full">
        {parts.map((p) => (
          <span key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
        ))}
      </div>
      <div className="mt-2 flex gap-4 text-xs text-text-secondary">
        {parts.map((p) => (
          <span key={p.label} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: p.color }} />
            {p.label} {Math.round((p.value / total) * 100)}%
          </span>
        ))}
      </div>
    </div>
  );
}
