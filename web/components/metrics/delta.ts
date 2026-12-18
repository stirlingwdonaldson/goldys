import { formatDifference, type FormatOptions, type Unit } from "@/lib/format";

export type Polarity = "higherIsBetter" | "lowerIsBetter" | "neutral";
export type Direction = "up" | "down" | "flat";
export type Tone = "good" | "bad" | "neutral";

export interface Band {
  min: number;
  max: number;
}

export interface Delta {
  direction: Direction;
  tone: Tone;
  word: string;
  amount: string;
}

const WORDS: Record<Polarity, Record<Exclude<Direction, "flat">, string>> = {
  higherIsBetter: { up: "ahead", down: "behind" },
  lowerIsBetter: { up: "over", down: "under" },
  neutral: { up: "up", down: "down" },
};

export function defaultTolerance(unit: Unit, reference: number): number {
  if (unit === "percent") return 0.05;
  if (unit === "count") return 0.5;
  if (unit === "hours") return 0.25;
  if (unit === "rating") return 0.05;
  return Math.abs(reference) * 0.005;
}

export function compare({ actual, reference, unit, polarity, tolerance, format }: {
  actual: number;
  reference: number;
  unit: Unit;
  polarity: Polarity;
  tolerance?: number;
  format?: FormatOptions;
}): Delta {
  const difference = actual - reference;
  if (Math.abs(difference) <= (tolerance ?? defaultTolerance(unit, reference))) {
    return { direction: "flat", tone: "neutral", word: polarity === "neutral" ? "level" : "on target", amount: "" };
  }
  const amount = formatDifference(difference, unit, format);
  const direction = difference > 0 ? "up" : "down";
  const tone: Tone = polarity === "neutral" ? "neutral"
    : (direction === "up") === (polarity === "higherIsBetter") ? "good" : "bad";
  return { direction, tone, word: WORDS[polarity][direction], amount };
}

export function compareToBand({ actual, band, unit, format }: {
  actual: number;
  band: Band;
  unit: Unit;
  format?: FormatOptions;
}): Delta {
  if (actual > band.max) {
    return { direction: "up", tone: "bad", word: "above band", amount: formatDifference(actual - band.max, unit, format) };
  }
  if (actual < band.min) {
    return { direction: "down", tone: "bad", word: "below band", amount: formatDifference(band.min - actual, unit, format) };
  }
  return { direction: "flat", tone: "good", word: "in band", amount: "" };
}

export function bandPosition(value: number, band: Band, padding = 0.5): { start: number; end: number; marker: number } {
  const width = band.max - band.min || Math.abs(band.max) || 1;
  const low = Math.min(band.min - width * padding, value);
  const high = Math.max(band.max + width * padding, value);
  const span = high - low;
  const at = (point: number) => ((point - low) / span) * 100;
  return { start: at(band.min), end: at(band.max), marker: at(value) };
}
