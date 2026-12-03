import type { SourceValue } from "@/lib/api";

export function parseAmount(value: string | null): number | null {
  if (value == null) return null;
  const cleaned = value.replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function difference(sources: SourceValue[]): number | null {
  if (sources.length !== 2) return null;
  const [a, b] = sources.map((s) => parseAmount(s.value));
  if (a == null || b == null) return null;
  return Math.abs(a - b);
}
