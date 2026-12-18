import { formatValue } from "@/lib/format";
import { toEntered, type TargetKind } from "./targets";

export function formatTarget(kind: TargetKind, values: readonly (number | null)[], { compact = true } = {}): string | null {
  if (values.some(value => value === null)) return null;
  const [first, second] = values.map(value => toEntered(kind, value!));
  switch (kind) {
    case "amount":
      return formatValue(first, "currency", { compact });
    case "percent":
      return formatValue(first, "percent", { precise: true });
    case "band":
      return first === -second
        ? `±${formatValue(second, "percent", { precise: true })}`
        : `${formatValue(first, "percent", { precise: true })} to ${formatValue(second, "percent", { precise: true })}`;
  }
}

export function describeSource(source: string | null): string | null {
  if (!source) return null;
  return /\.xlsx/i.test(source) || /workbook/i.test(source) ? "KPI workbook" : source;
}
