

export type Numeric = number | string | null | undefined;

const LOCALE = "en-AU";
export const EMPTY = "—";

export function toNumber(v: Numeric): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function formatCurrency(v: Numeric, options: { cents?: boolean } = {}): string {
  const n = toNumber(v);
  if (n == null) return EMPTY;
  const cents = options.cents ?? true;
  return n.toLocaleString(LOCALE, {
    style: "currency",
    currency: "AUD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
}

export function formatNumber(v: Numeric, maxDecimals = 0): string {
  const n = toNumber(v);
  return n == null ? EMPTY : n.toLocaleString(LOCALE, { maximumFractionDigits: maxDecimals });
}

export function formatPercent(ratio: Numeric): string {
  const n = toNumber(ratio);
  return n == null ? EMPTY : `${(n * 100).toFixed(0)}%`;
}

export function formatHours(v: Numeric): string {
  const n = toNumber(v);
  return n == null ? EMPTY : `${formatNumber(n, 1)} h`;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatDay(isoDate: string): string {
  const m = ISO_DATE.exec(isoDate);
  if (!m) return isoDate;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatFullDay(isoDate: string): string {
  const m = ISO_DATE.exec(isoDate);
  if (!m) return isoDate;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatShortDay(value: unknown): string {
  const s = String(value);
  const m = ISO_DATE.exec(s);
  if (!m) return s;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "short",
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatRecentTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(LOCALE, { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return time;
  return `${d.toLocaleDateString(LOCALE, { day: "numeric", month: "short" })}, ${time}`;
}

export function humanizeKey(key: string): string {
  const words = key.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function formatAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  const minutes = Math.max(0, Math.floor((now.getTime() - then) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes === 1) return "1 min ago";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours === 1) return "1 hour ago";
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}
