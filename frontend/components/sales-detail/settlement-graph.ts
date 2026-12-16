import type { SankeyFlow, SankeyTone } from "@/components/data-display/sankey-chart";
import { formatCurrency, formatNumber, toNumber, type Numeric } from "@/lib/format";
import type { DeletedSaleDay, PaymentMix, SaleItemMix } from "@/lib/api/types";

export interface SettlementItem {
  id: string;
  label: string;
  value: number | null;
}

export interface SettlementInput {

  itemsRung: SettlementItem[];

  deletedOrders: { count: number; value: number | null };

  tenders: SettlementItem[];
  hasConflict?: boolean;
  hasCoverageGap?: boolean;
}

export interface SettlementSources {
  saleItemMix: SaleItemMix[];
  paymentMix: PaymentMix[];
  deletedSaleTotals: DeletedSaleDay[];
}

function sumAmounts(values: Numeric[]): number | null {
  if (values.length === 0) return null;
  let units = 0;
  for (const value of values) {
    const amount = toNumber(value);
    if (amount === null) return null;
    units += Math.round(amount * 10_000);
    if (!Number.isSafeInteger(units)) return null;
  }
  return units / 10_000;
}

function cents(value: number | null): number | null {
  if (value === null) return null;
  const units = Math.round(value * 10_000);
  const rounded = Math.round(Math.abs(units) / 100);
  return rounded === 0 ? 0 : Math.sign(units) * rounded;
}

function groupTotals<T>(rows: T[], name: (row: T) => string, value: (row: T) => Numeric): SettlementItem[] {
  const groups = new Map<string, Numeric[]>();
  for (const row of rows) {
    const key = name(row);
    const values = groups.get(key) ?? [];
    values.push(value(row));
    groups.set(key, values);
  }
  return [...groups.entries()]
    .map(([label, values]) => ({ id: label, label, value: sumAmounts(values) }))
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
}

export function buildSettlementInput(sources: SettlementSources): SettlementInput {
  const saleDates = new Set(sources.saleItemMix.map((row) => row.tradingDate));
  const paymentDates = new Set(sources.paymentMix.map((row) => row.tradingDate));
  return {
    itemsRung: groupTotals(sources.saleItemMix, (r) => r.categoryName, (r) => r.amount),
    tenders: groupTotals(sources.paymentMix, (r) => r.paymentTypeName, (r) => r.amount),
    deletedOrders: {
      count: sources.deletedSaleTotals.reduce((count, day) => count + day.count, 0),
      value: sumAmounts(sources.deletedSaleTotals.map((day) => day.totalIncTax)),
    },
    hasConflict: [...sources.saleItemMix, ...sources.paymentMix, ...sources.deletedSaleTotals]
      .some((row) => row.hasConflict),
    hasCoverageGap: saleDates.size !== paymentDates.size || [...saleDates].some((date) => !paymentDates.has(date)),
  };
}

function formatDifference(value: number | null): string {
  if (value === null) return "Unavailable";
  if (value > 0) return `+${formatCurrency(value)}`;
  if (value < 0) return `−${formatCurrency(-value)}`;
  return formatCurrency(0);
}

function comparisonTone(difference: number | null, qualified: boolean): SankeyTone {
  if (difference === null) return "missing";
  return difference !== 0 || qualified ? "warn" : "ok";
}

export interface SettlementSummary {
  sales: string;
  payments: string;
  difference: string;
  tone: SankeyTone;
  deletedOrders: string;
}

/** An amount that counts in the totals but cannot be drawn as a flow. */
export interface UndrawnAmount {
  label: string;
  amount: string;
  reason: "negative" | "missing" | "zero";
}

export interface SettlementSankey {
  flow: SankeyFlow;
  summary: SettlementSummary;
  undrawn: UndrawnAmount[];
}

const STAGES = ["Merchandise", "Sales", "Tenders", "POS payments"];

export function buildSettlementSankey(input: SettlementInput): SettlementSankey {
  const salesCents = cents(sumAmounts(input.itemsRung.map((item) => item.value)));
  const paymentCents = cents(sumAmounts(input.tenders.map((item) => item.value)));
  const salesRecorded = salesCents === null ? null : salesCents / 100;
  const posPayments = paymentCents === null ? null : paymentCents / 100;
  const difference = salesCents === null || paymentCents === null ? null : (paymentCents - salesCents) / 100;
  const tone = comparisonTone(difference, Boolean(input.hasConflict || input.hasCoverageGap));

  const undrawn: UndrawnAmount[] = [];
  // Sankey widths cannot be negative or absent: those amounts stay in the totals
  // and are listed beside the chart instead of being drawn or treated as zero.
  const drawable = (item: SettlementItem): item is SettlementItem & { value: number } => {
    if (item.value !== null && item.value > 0) return true;
    undrawn.push({
      label: item.label,
      amount: formatCurrency(item.value),
      reason: item.value === null ? "missing" : item.value < 0 ? "negative" : "zero",
    });
    return false;
  };
  const items = input.itemsRung.filter(drawable);
  const tenders = input.tenders.filter(drawable);

  const flow: SankeyFlow = { stages: STAGES, nodes: [], links: [] };
  if (items.length > 0) {
    flow.nodes.push(...items.map((item) => ({ id: `items:${item.id}`, label: item.label, stage: 0, valueLabel: formatCurrency(item.value) })));
    flow.links.push(...items.map((item) => ({ source: `items:${item.id}`, target: "sales", value: item.value })));
  }
  flow.nodes.push({ id: "sales", label: "Merchandise sales", stage: 1, valueLabel: formatCurrency(salesRecorded), tone: salesRecorded === null ? "missing" : "neutral" });
  if (tenders.length > 0) {
    flow.nodes.push(...tenders.map((tender) => ({ id: `tender:${tender.id}`, label: tender.label, stage: 2, valueLabel: formatCurrency(tender.value) })));
    flow.nodes.push({ id: "settled", label: "POS payments", stage: 3, valueLabel: formatCurrency(posPayments), tone });
    for (const tender of tenders) flow.links.push({ source: "sales", target: `tender:${tender.id}`, value: tender.value });
    for (const tender of tenders) flow.links.push({ source: `tender:${tender.id}`, target: "settled", value: tender.value });
  }

  return {
    flow,
    summary: {
      sales: `${formatCurrency(salesRecorded)} incl. GST`,
      payments: formatCurrency(posPayments),
      difference: formatDifference(difference),
      tone,
      deletedOrders: `${formatNumber(input.deletedOrders.count)} orders · ${formatCurrency(input.deletedOrders.value)}`,
    },
    undrawn,
  };
}
