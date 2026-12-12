import type { SalesNature, StocktakeHeader, StocktakeLine, StocktakeList, StocktakeLines, WastageLine, WastagePage } from "./types";

// Deterministic demo fixtures. They deliberately include the hard states: lines without cost,
// waste without a reason, unclassified items, a partial stocktake, a unit change between counts,
// lines with no stock identity, and items that appear in only one stocktake.

const NOTICE_SOURCE = "Demo data: recorded in Cooking the Books; waste or counts not entered there are not shown";
const NOTICE_VALUE = "Values are source unit cost × quantity with an unverified currency, tax and valuation basis";

const WASTE_ITEMS: { name: string; unit: string; cost: number | null; nature: SalesNature; supplier: string | null }[] = [
  { name: "chip supa crunch 10mm", unit: "kilograms", cost: 4.72, nature: "FOOD", supplier: "Sealane food services" },
  { name: "beef brisket", unit: "kilograms", cost: 18.9, nature: "FOOD", supplier: "Victorian Meats" },
  { name: "carlton draught keg 50l", unit: "litres", cost: 6.1, nature: "BEVERAGE", supplier: "CUB" },
  { name: "sourdough loaf", unit: "each", cost: 5.5, nature: "FOOD", supplier: "Baker Bros" },
  { name: "house red", unit: "bottles", cost: 9.8, nature: "BEVERAGE", supplier: "Paramount Liquor" },
  { name: "cos lettuce", unit: "each", cost: null, nature: "FOOD", supplier: null },
  { name: "staff meal", unit: "portions", cost: 3.2, nature: "UNKNOWN", supplier: null },
];
const REASONS = ["Expired", "Spoiled", "Over-production", "Dropped / broken", null, "Line cleaning"];

function isoDay(base: string, offset: number): string {
  const d = new Date(`${base}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function demoWastage(from: string, to: string): WastagePage {
  const lines: WastageLine[] = [];
  const span = Math.max(0, daysBetween(from, to));
  // One record every other day; each record has two to four lines.
  for (let day = 0; day <= span; day += 2) {
    const date = isoDay(from, day);
    const recordId = 1000 + Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000) % 10_000;
    const count = 2 + (recordId % 3);
    for (let n = 0; n < count; n++) {
      const item = WASTE_ITEMS[(recordId + n * 3) % WASTE_ITEMS.length];
      const quantity = [0.5, 1, 2, 3, 4.5][(recordId + n) % 5];
      lines.push({
        sourceSystem: "CTB", sourceRecordRef: `wastage:${recordId}:${n + 1}`, wastageRecordId: recordId, lineId: n + 1,
        date, productName: item.name, recipeId: null, supplierName: item.supplier, quantity, unit: item.unit,
        unitSize: null, unitCost: item.cost, lineValue: item.cost === null ? null : Math.round(quantity * item.cost * 10_000) / 10_000,
        reason: REASONS[(recordId + n) % REASONS.length], salesNature: item.nature,
      });
    }
  }
  lines.sort((a, b) => b.date.localeCompare(a.date) || b.wastageRecordId - a.wastageRecordId || a.lineId - b.lineId);
  return { from, to, lines, truncated: false, notices: [NOTICE_SOURCE, NOTICE_VALUE] };
}

const COUNT_ITEMS: { stockId: number | null; code: string | null; name: string; area: string; unit: string; cost: number | null; base: number }[] = [
  { stockId: 101, code: "BRISK", name: "beef brisket", area: "Cool room", unit: "kilograms", cost: 18.9, base: 24 },
  { stockId: 102, code: "CHIPS", name: "chip supa crunch 10mm", area: "Freezer", unit: "kilograms", cost: 4.72, base: 60 },
  { stockId: 103, code: "CD50", name: "carlton draught keg 50l", area: "Keg room", unit: "kegs", cost: 305, base: 6 },
  { stockId: 104, code: "HRED", name: "house red", area: "Bottle shop", unit: "bottles", cost: 9.8, base: 48 },
  { stockId: 105, code: "OIL20", name: "canola oil 20l", area: "Dry store", unit: "drums", cost: 62, base: 4 },
  { stockId: 106, code: "FLOUR", name: "plain flour", area: "Dry store", unit: "kilograms", cost: 1.4, base: 30 },
  { stockId: null, code: null, name: "house-made relish", area: "Cool room", unit: "jars", cost: null, base: 12 },
];

function demoStocktakeIds(from: string, to: string): { id: number; date: string }[] {
  const out: { id: number; date: string }[] = [];
  // Weekly stocktakes on Tuesdays (UTC day 2).
  for (let day = Math.max(0, daysBetween(from, to)); day >= 0; day--) {
    const date = isoDay(from, day);
    if (new Date(`${date}T00:00:00Z`).getUTCDay() === 2) out.push({ id: Math.round(Date.parse(`${date}T00:00:00Z`) / 604_800_000), date });
  }
  return out;
}

function demoLinesFor(id: number): StocktakeLine[] {
  const partial = id % 5 === 0;
  return COUNT_ITEMS.flatMap((item, index) => {
    if (partial && item.area !== "Keg room" && item.area !== "Bottle shop") return [];
    if (item.code === "FLOUR" && id % 3 === 0) return []; // not counted every week
    const quantity = item.code === "OIL20" && id % 7 === 0 ? null : item.base + ((id * (index + 3)) % 9) - 4;
    // The oil is sometimes counted in litres instead of drums: a unit change, not a quantity change.
    const unit = item.code === "OIL20" && id % 4 === 0 ? "litres" : item.unit;
    const cost = unit === "litres" ? 3.1 : item.cost;
    return [{
      sourceRecordRef: `stocktake:${id}:${index + 1}`, lineId: index + 1, area: item.area, stockId: item.stockId,
      stockCode: item.code, productName: item.name, supplierName: null, quantity,
      unit, unitCost: cost, lineValue: quantity === null || cost === null ? null : Math.round(quantity * cost * 100) / 100,
    }];
  });
}

export function demoStocktakes(from: string, to: string): StocktakeList {
  const stocktakes: StocktakeHeader[] = demoStocktakeIds(from, to).map(({ id, date }) => {
    const lines = demoLinesFor(id);
    const valued = lines.filter(line => line.lineValue !== null);
    const known = valued.length ? Math.round(valued.reduce((sum, line) => sum + (line.lineValue ?? 0), 0) * 100) / 100 : null;
    return {
      sourceSystem: "CTB", stocktakeId: id, date, description: id % 5 === 0 ? "Bar spot check" : `Weekly count`,
      outletName: "Demo pub", sourceTotalValue: id % 6 === 0 ? null : known, partial: id % 5 === 0 ? true : id % 11 === 0 ? null : false,
      locked: date < isoDay(to, -7), lineCount: lines.length, linesWithoutValue: lines.length - valued.length,
      knownLineValue: known, areaCount: new Set(lines.map(line => line.area)).size,
    };
  });
  return { from, to, stocktakes, truncated: false, notices: [NOTICE_SOURCE, "A count is stock on hand at its stocktake date, not a running balance", NOTICE_VALUE] };
}

export function demoStocktakeLines(stocktakeId: number): StocktakeLines {
  return { stocktakeId, lines: demoLinesFor(stocktakeId), truncated: false, notices: [NOTICE_VALUE] };
}
