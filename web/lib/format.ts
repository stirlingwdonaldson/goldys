export type Unit = "currency" | "percent" | "count" | "hours" | "rating";

const MINUS = "−";

const wholeDollars = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", minimumFractionDigits: 2 });
const whole = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-AU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const upToTwoDecimals = new Intl.NumberFormat("en-AU", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function signed(value: number, body: (magnitude: number) => string): string {
  return value < 0 ? `${MINUS}${body(-value)}` : body(value);
}

function compactDollars(magnitude: number): string {
  if (magnitude < 1000) return wholeDollars.format(magnitude);
  if (magnitude < 1_000_000) return `$${trimZero(oneDecimal.format(magnitude / 1000))}k`;
  return `$${trimZero(oneDecimal.format(magnitude / 1_000_000))}m`;
}

function trimZero(text: string): string {
  return text.endsWith(".0") ? text.slice(0, -2) : text;
}

export interface FormatOptions {
  compact?: boolean;
  cents?: boolean;
  precise?: boolean;
}

export function formatValue(value: number, unit: Unit, options: FormatOptions = {}): string {
  switch (unit) {
    case "currency":
      if (options.cents) return signed(value, magnitude => cents.format(magnitude));
      return signed(value, magnitude => (options.compact ? compactDollars(magnitude) : wholeDollars.format(magnitude)));
    case "percent":
      return signed(value, magnitude => `${(options.precise ? upToTwoDecimals : oneDecimal).format(magnitude)}%`);
    case "count":
      return signed(value, magnitude => whole.format(magnitude));
    case "hours":
      return signed(value, magnitude => `${trimZero(oneDecimal.format(magnitude))}\u00a0h`);
    case "rating":
      return signed(value, magnitude => oneDecimal.format(magnitude));
  }
}

export function formatAverage(value: number): string {
  return signed(value, magnitude => oneDecimal.format(magnitude));
}

export function formatDifference(magnitude: number, unit: Unit, options: FormatOptions = {}): string {
  const size = Math.abs(magnitude);
  if (unit === "percent") return `${oneDecimal.format(size)} pts`;
  return formatValue(size, unit, options);
}

export function parseEntered(text: string): number | null {
  const cleaned = text.replace(/[$,%\s]/g, "");
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}
