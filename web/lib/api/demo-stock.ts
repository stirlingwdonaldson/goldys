import "server-only";
import { addDays, formatDay, venueToday, weekOf } from "@/lib/url-state/period";
import { demoNetSales, demoUncostedWastageDay, demoWastageValue } from "./demo-reporting";
import { demoPdf } from "./demo-pdf";
import { ApiError } from "./errors";
import type {
  ActualCogs,
  CogsStocktake,
  CogsWeek,
  CogsWeekStatus,
  DataPage,
  InventoryLineBreakdown,
  InventorySummary,
  InvoiceDetail,
  InvoiceDocument,
  InvoiceFilter,
  InvoiceIngestFlag,
  InvoiceSummary,
  LineGraphNode,
  RecipeComposition,
  RecipeCosting,
  RecipeDetails,
  RecipeEvidence,
  RecipeField,
  RecipeSection,
  SalesNature,
  StockApi,
  StockVariance,
  StockVarianceGroup,
  StockVarianceItem,
  StockVarianceKey,
  StockVariancePeriod,
  StocktakeHeader,
  StocktakeLine,
  StocktakeLines,
  StocktakeList,
  WastageLine,
  WastagePage,
} from "./types";

const NOTICE = "DEMO data.";

function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

function datesOf(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

interface Item { code: string; name: string; supplier: string; unit: string; cost: number; nature: SalesNature; area: string }

const ITEMS: Item[] = [
  { code: "MT101", name: "Beef rump 1kg", supplier: "Vic Meat Co", unit: "kg", cost: 24.5, nature: "FOOD", area: "Cool room" },
  { code: "MT114", name: "Chicken breast 1kg", supplier: "Vic Meat Co", unit: "kg", cost: 13.8, nature: "FOOD", area: "Cool room" },
  { code: "SF220", name: "Barramundi fillet 1kg", supplier: "Bay Seafood", unit: "kg", cost: 32, nature: "FOOD", area: "Freezer" },
  { code: "VG310", name: "Cos lettuce", supplier: "Market Fresh", unit: "each", cost: 2.4, nature: "FOOD", area: "Cool room" },
  { code: "VG318", name: "Potatoes 10kg", supplier: "Market Fresh", unit: "bag", cost: 16, nature: "FOOD", area: "Dry store" },
  { code: "DY405", name: "Cream 2L", supplier: "Dairy Direct", unit: "each", cost: 9.6, nature: "FOOD", area: "Cool room" },
  { code: "BK512", name: "Brioche buns 12", supplier: "Laneway Bakery", unit: "pack", cost: 11, nature: "FOOD", area: "Dry store" },
  { code: "BR601", name: "Pale ale keg 50L", supplier: "Brewers Direct", unit: "keg", cost: 265, nature: "BEVERAGE", area: "Cellar" },
  { code: "BR612", name: "Lager keg 50L", supplier: "Brewers Direct", unit: "keg", cost: 248, nature: "BEVERAGE", area: "Cellar" },
  { code: "WN704", name: "House shiraz 750ml", supplier: "Yarra Wines", unit: "bottle", cost: 11.5, nature: "BEVERAGE", area: "Bar" },
  { code: "WN711", name: "Sauvignon blanc 750ml", supplier: "Yarra Wines", unit: "bottle", cost: 10.8, nature: "BEVERAGE", area: "Bar" },
  { code: "SP808", name: "Vodka 700ml", supplier: "Spirit House", unit: "bottle", cost: 38, nature: "BEVERAGE", area: "Bar" },
];

const REASONS = ["Spoiled", "Over-prepped", "Dropped", "Returned by guest", "Expired", null];

export function demoWastageLines(from: string, to: string, today = venueToday()): WastageLine[] {
  const lines: WastageLine[] = [];
  for (const date of datesOf(from, to)) {
    if (date >= today) continue;
    const uncosted = date === demoUncostedWastageDay(today);
    const value = uncosted ? demoWastageValue(addDays(date, 1), today) : demoWastageValue(date, today);
    if (value === null) continue;
    const count = 2 + Math.floor(hash(`n${date}`) * 3);
    let left = value;
    for (let index = 0; index < count; index++) {
      const item = ITEMS[Math.floor(hash(`i${date}${index}`) * ITEMS.length)];
      const lineValue = index === count - 1 ? left : Math.round(value * (0.2 + hash(`v${date}${index}`) * 0.3));
      left -= lineValue;
      const missingCost = uncosted && index === 0;
      lines.push({
        sourceSystem: "CTB",
        sourceRecordRef: `W-${date}`,
        wastageRecordId: Number(date.replaceAll("-", "")),
        lineId: index + 1,
        date,
        productName: item.name,
        recipeId: null,
        supplierName: item.supplier,
        quantity: round(Math.max(lineValue, 1) / item.cost),
        unit: item.unit,
        unitSize: null,
        unitCost: missingCost ? null : item.cost,
        lineValue: missingCost ? null : round(lineValue),
        reason: REASONS[Math.floor(hash(`r${date}${index}`) * REASONS.length)],
        salesNature: item.nature,
      });
    }
  }
  return lines;
}

export function demoStocktakeId(date: string): number {
  return Number(date.replaceAll("-", ""));
}

function stocktakeDates(from: string, to: string, today: string): string[] {
  const dates: string[] = [];
  for (let monday = weekOf(from).start; monday <= to && monday < today; monday = addDays(monday, 7)) {
    if (monday >= from) dates.push(monday);
  }
  return dates;
}

const COGS_BASIS = [
  "Actual COGS = opening stock + invoice purchases ex GST − closing stock, for Food (CTB GL 500) and Bev (GL 502). Whole-venue COGS is Food plus Bev.",
  "A Monday–Sunday week closes on the first full count of Goldy's Tavern - DTP taken one to three days after its Sunday; it opens on the previous week's closing stocktake. Partial counts, other outlets, counts under half the usual stock value, counts missing lines and counts that leave out 15% or more of the previous count's value are skipped. Until that count arrives the week waits; without one, COGS is missing, never estimated.",
  "Each invoice line takes its stock item's GL code in CTB, else its supplier's. Invoices coded to other accounts (linen, gas, repairs, energy and the like) and lines with no GL code are left out and shown beside the week.",
  "Stock values are the stocktake header totals CTB reports, split by Food and Bev in proportion to the counted lines' GL codes. Counted recipes (batched cocktails and syrups) are Bev.",
  "The weekly count covers bar stock and a few dry goods, not the kitchen. Food COGS is therefore close to food purchases and assumes kitchen stock held steady.",
  "COGS % is COGS over the week's net sales ex GST: Food and Bev over their own sales, whole venue over every department.",
  "CTB's Food P&L COGS is shown as a cross-check only: it uses purchases including GST.",
];

interface DemoMissingCount { status: CogsWeekStatus; reason: (verb: "open" | "close") => string }

function demoStockValue(date: string, today: string): CogsStocktake | DemoMissingCount {
  const window = `${formatDay(date, false)} to ${formatDay(addDays(date, 2), false)}`;
  if (date >= today) return { status: "WAITING_FOR_COUNT", reason: verb => `Waiting for a stocktake from ${window} to ${verb} the week` };
  const id = demoStocktakeId(date);
  if (date === addDays(weekOf(today).start, -35)) {
    return { status: "NO_COUNT", reason: verb => `No full stocktake from ${window} to ${verb} the week: stocktake ${id} on ${formatDay(date, false)} has no stock value` };
  }
  const value = round(28000 + hash(`stock${date}`) * 4000);
  const food = round(300 + hash(`food${date}`) * 400);
  return { stocktakeId: id, date, value, food, bev: round(value * 0.96 - food) };
}

function demoCogsWeek(monday: string, today: string): CogsWeek {
  const sunday = addDays(monday, 6);
  const opening = demoStockValue(monday, today);
  const closing = demoStockValue(addDays(sunday, 1), today);
  const sales = datesOf(monday, sunday).map(date => demoNetSales(date, today));
  const netSales = sales.every(value => value !== null) ? sales.reduce<number>((sum, value) => sum + (value ?? 0), 0) : null;
  const [status, missingReason]: [CogsWeekStatus, string | null] = "reason" in opening ? [opening.status, opening.reason("open")]
    : "reason" in closing ? [closing.status, closing.reason("close")] : ["CLOSED", null];
  const consumed = round(sales.reduce<number>((sum, value) => sum + (value ?? 14000), 0) * (0.27 + hash(`cogs${monday}`) * 0.06));
  const open = "reason" in opening ? null : opening, close = "reason" in closing ? null : closing;
  const purchasesExGst = sunday < today ? round(consumed + (close?.value ?? 30000) - (open?.value ?? 30000)) : null;
  const counted = (count: CogsStocktake) => (count.food ?? 0) + (count.bev ?? 0);
  const cogs = missingReason === null && open && close && purchasesExGst !== null ? round(counted(open) + purchasesExGst - counted(close)) : null;
  const ctbCogs = cogs === null || hash(`ctb${monday}`) < 0.25 ? null : round(cogs + (purchasesExGst ?? 0) * 0.1);
  const split = cogs !== null && open && close && purchasesExGst !== null;
  const foodPurchases = split ? round(purchasesExGst * 0.38) : 0;
  const side = (opening: number, purchases: number, closing: number, sales: number | null) => {
    const value = round(opening + purchases - closing);
    return { openingStock: opening, purchasesExGst: purchases, closingStock: closing, cogs: value, netSales: sales, cogsPercent: sales ? round((value / sales) * 100) : null };
  };
  return {
    weekStart: monday, weekEnd: sunday, opening: open, closing: close,
    purchasesExGst, invoices: sunday < today ? invoicesBetween(monday, sunday, today).length : 0, cogs, netSales,
    cogsPercent: cogs === null || !netSales ? null : round((cogs / netSales) * 100),
    status, missingReason, ctbCogs, ctbDifference: cogs === null || ctbCogs === null ? null : round(cogs - ctbCogs),
    food: split ? side(open.food ?? 0, foodPurchases, close.food ?? 0, netSales === null ? null : round(netSales * 0.42)) : null,
    bev: split ? side(open.bev ?? 0, round(purchasesExGst - foodPurchases), close.bev ?? 0, netSales === null ? null : round(netSales * 0.55)) : null,
    otherGlPurchasesExGst: purchasesExGst === null ? null : round(800 + hash(`other${monday}`) * 3000),
    unclassifiedPurchasesExGst: purchasesExGst === null ? null : round(hash(`uncoded${monday}`) * 600),
  };
}

const VARIANCE_BASIS = [
  "Figures come from Cooking the Books' own variance report, between two usable counts of Goldy's Tavern - DTP. Each figure covers those stocktake dates, not the calendar week.",
  "Variance = counted stock − the stock CTB expected, times CTB's supplier cost. Minus means less stock than expected.",
];

const DEMO_VARIANCE_ITEMS: { key: StockVarianceKey; name: string; category: string; size: number; sold: boolean; once: boolean }[] = [
  { key: "KEGS", name: "Demo Draught Keg", category: "Kegs", size: -2400, sold: false, once: false },
  { key: "KEGS", name: "Demo Pale Ale Keg", category: "Kegs", size: -900, sold: false, once: true },
  { key: "KEGS", name: "Demo Pinot Gris Keg", category: "Wine - Kegs", size: -300, sold: true, once: false },
  { key: "BEV", name: "Demo House Vodka 700ml", category: "Spirits", size: -210, sold: true, once: false },
  { key: "BEV", name: "Demo Sparkling Water", category: "Non Alcoholic", size: 340, sold: true, once: false },
  { key: "BEV", name: "Demo Shiraz", category: "Wine", size: -120, sold: false, once: true },
];

function demoVarianceGroup(key: StockVarianceKey, closing: string): StockVarianceGroup {
  const largest: StockVarianceItem[] = DEMO_VARIANCE_ITEMS.filter(item => item.key === key).map(item => ({
    stockCode: null, description: item.name, category: item.category, salesRecorded: item.sold, countedOnce: item.once,
    variance: round(item.size * (0.6 + hash(`${item.name}${closing}`) * 0.8)),
  })).sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
  const sum = (items: readonly StockVarianceItem[]) => round(items.reduce((total, item) => total + item.variance, 0));
  if (!largest.length) return {
    key, variance: null, under: null, over: null, openingValue: null, closingValue: null, itemsCounted: key === "FOOD" ? 6 : 0, itemsNotCounted: key === "FOOD" ? 48 : 0,
    itemsCountedOnce: 0, itemsWithoutSales: 0, varianceWithoutSales: null, largest: [],
    missingReason: key === "FOOD" ? "Only 6 of 54 items were counted: the kitchen has no current count" : "No items were counted",
  };
  const unsold = largest.filter(item => !item.salesRecorded);
  return {
    key, variance: sum(largest), under: sum(largest.filter(item => item.variance < 0)), over: sum(largest.filter(item => item.variance > 0)),
    openingValue: 9000, closingValue: 8600, itemsCounted: largest.length, itemsNotCounted: 1, itemsCountedOnce: largest.filter(item => item.countedOnce).length,
    itemsWithoutSales: unsold.length, varianceWithoutSales: sum(unsold), missingReason: null, largest,
  };
}

export function demoStockVariance(from: string, to: string, today = venueToday()): StockVariance {
  const periods: StockVariancePeriod[] = [];
  const skippedStocktakes: string[] = [];
  let opening: CogsStocktake | null = null;
  for (let monday = weekOf(addDays(from, -14)).start; monday <= addDays(to, 7) && monday < today; monday = addDays(monday, 7)) {
    const count = demoStockValue(monday, today);
    if ("reason" in count) {
      if (monday >= from) skippedStocktakes.push(`stocktake ${demoStocktakeId(monday)} on ${formatDay(monday, false)} has no stock value`);
      continue;
    }
    if (opening && opening.date <= to && count.date > from) {
      const fetched = periods.length > 0 || addDays(count.date, 35) >= today;
      periods.push({
        openingStocktakeId: opening.stocktakeId, openingDate: opening.date, closingStocktakeId: count.stocktakeId, closingDate: count.date,
        recordedAt: fetched ? `${count.date}T18:00:00Z` : null,
        missingReason: fetched ? null : "CTB's variance report for these stocktakes has not been brought in yet",
        groups: fetched ? (["FOOD", "BEV", "KEGS", "OTHER"] as const).map(key => demoVarianceGroup(key, count.date)) : [],
      });
    }
    opening = count;
  }
  return { from, to, periods, skippedStocktakes, basis: [NOTICE, ...VARIANCE_BASIS] };
}

export function demoActualCogs(from: string, to: string, today = venueToday()): ActualCogs {
  const weeks: CogsWeek[] = [];
  for (let monday = weekOf(from).start; monday <= to; monday = addDays(monday, 7)) weeks.push(demoCogsWeek(monday, today));
  return { from, to, weeks, basis: [NOTICE, ...COGS_BASIS] };
}

function isSpotCheck(date: string): boolean {
  return hash(`spot${date}`) < 0.15;
}

export function demoStocktakeLines(stocktakeId: number): StocktakeLine[] {
  const digits = String(stocktakeId);
  const date = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  const items = isSpotCheck(date) ? ITEMS.slice(0, 4) : ITEMS;
  return items.map((item, index) => {
    const quantity = round(item.unit === "keg" ? 4 + hash(`q${date}${item.code}`) * 10 : 40 + hash(`q${date}${item.code}`) * 260, 1);
    const unknown = index === 3 && !isSpotCheck(date);
    return {
      sourceRecordRef: `S-${stocktakeId}-${index + 1}`,
      lineId: index + 1,
      area: item.area,
      stockId: 1000 + index,
      stockCode: item.code,
      productName: item.name,
      supplierName: item.supplier,
      quantity,
      unit: item.unit,
      unitCost: unknown ? null : item.cost,
      lineValue: unknown ? null : round(quantity * item.cost),
    };
  });
}

function stocktakeHeader(date: string, today: string): StocktakeHeader {
  const id = demoStocktakeId(date);
  const lines = demoStocktakeLines(id);
  const known = lines.flatMap(line => line.lineValue === null ? [] : [line.lineValue]);
  const sourceTotal = lines.reduce((sum, line, index) => sum + (line.quantity ?? 0) * (line.unitCost ?? ITEMS[index].cost), 0);
  return {
    sourceSystem: "CTB",
    stocktakeId: id,
    date,
    description: isSpotCheck(date) ? "Spot check" : "Weekly count",
    outletName: "Goldy's",
    sourceTotalValue: round(sourceTotal),
    partial: isSpotCheck(date) ? true : hash(`full${date}`) < 0.2 ? null : false,
    locked: date < addDays(today, -14),
    lineCount: lines.length,
    linesWithoutValue: lines.length - known.length,
    knownLineValue: known.length ? round(known.reduce((sum, value) => sum + value, 0)) : null,
    areaCount: new Set(lines.map(line => line.area)).size,
  };
}

const SUPPLIERS = [...new Set(ITEMS.map(item => item.supplier))];

interface DemoInvoice { summary: InvoiceSummary; lines: LineGraphNode[] }

function invoicesOn(date: string, today: string): DemoInvoice[] {
  if (date >= today) return [];
  return SUPPLIERS.flatMap((supplier, index) => {
    if (hash(`d${date}${supplier}`) > 0.32) return [];
    const items = ITEMS.filter(item => item.supplier === supplier);
    const lines: LineGraphNode[] = items.map(item => {
      const quantity = item.unit === "keg" ? 2 + Math.floor(hash(`k${date}${item.code}`) * 4) : 6 + Math.floor(hash(`k${date}${item.code}`) * 30);
      const unitCost = round(item.cost * (0.96 + hash(`c${date}${item.code}`) * 0.08));
      return { productNameKey: item.name, stockCode: item.code, quantity, unitCost, lineTotal: round(quantity * unitCost), uom: item.unit };
    });
    const exTax = round(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    const number = `${supplier.split(" ")[0].toUpperCase()}-${date.replaceAll("-", "").slice(2)}${index}`;
    const unknownTotal = hash(`t${number}`) < 0.015;
    return [{
      summary: {
        invoiceId: `inv-${number}`,
        supplierId: `sup-${index}`,
        pdfStatus: hash(`p${number}`) < 0.03 ? "NOT_LINKED" : "AVAILABLE",
        supplierName: supplier,
        invoiceNumber: number,
        invoiceDate: date,
        dueDate: addDays(date, 14),
        totalAmount: unknownTotal ? null : round(exTax * 1.1),
        purchaseNumber: hash(`po${number}`) < 0.5 ? `PO${number.slice(-5)}` : null,
        hasPdf: hash(`p${number}`) >= 0.03,
      },
      lines,
    }];
  });
}

function invoicesBetween(from: string, to: string, today: string): DemoInvoice[] {
  return datesOf(from, to).flatMap(date => invoicesOn(date, today)).reverse();
}

function findInvoice(match: (invoice: DemoInvoice) => boolean, today: string): DemoInvoice {
  const found = invoicesBetween(addDays(today, -400), addDays(today, -1), today).find(match);
  if (!found) throw new ApiError("NOT_FOUND", "Invoice not found.", undefined, undefined, { status: 404, kind: "http" });
  return found;
}

function detail(invoice: DemoInvoice): InvoiceDetail {
  const subtotal = round(invoice.lines.reduce((sum, line) => sum + line.lineTotal, 0));
  return {
    ...invoice.summary,
    canReadDocuments: true,
    lineSubtotal: subtotal,
    headerDifference: invoice.summary.totalAmount === null ? null : round(invoice.summary.totalAmount - subtotal * 1.1),
    notices: [NOTICE],
    amountExTax: invoice.summary.totalAmount === null ? null : subtotal,
    gstAmount: invoice.summary.totalAmount === null ? null : round(subtotal * 0.1),
    freightAmount: null,
    lines: invoice.lines,
  };
}

function demoDocuments(invoice: DemoInvoice): InvoiceDocument[] {
  const { invoiceId, invoiceNumber, invoiceDate, hasPdf } = invoice.summary;
  if (!hasPdf) return [];
  const first = { documentId: `${invoiceId}-doc-1`, filename: `${invoiceNumber}.pdf`, linkedAt: `${invoiceDate}T09:00:00Z` };
  if (hash(`resent${invoiceNumber}`) >= 0.25) return [first];
  return [first, { documentId: `${invoiceId}-doc-2`, filename: `${invoiceNumber}-resent.pdf`, linkedAt: `${addDays(invoiceDate, 1)}T09:00:00Z` }];
}

interface DemoRecipe {
  name: string; folder: string; portion: string | null; cost: number | null; price: number | null; uses: string[];
  stale?: boolean; lastSold?: { price: number; daysAgo: number }; subRecipes?: string[]; method?: string;
  allergens?: string[]; dietary?: string[]; dietaryFailed?: boolean; noDetails?: boolean;
}

const RECIPES: DemoRecipe[] = [
  { name: "Chicken parma", folder: "Mains", portion: "1 portion", cost: 7.4, price: 29, uses: ["MT114", "VG318", "VG310"],
    method: "Crumb the breast, fry until golden.\nTop with napoli and cheese, finish under the grill.", allergens: ["Gluten", "Milk", "Egg"], dietary: [] },
  { name: "Rump steak 300g", folder: "Mains", portion: "300 g", cost: 12.9, price: 38, uses: ["MT101", "VG318"], subRecipes: ["House gravy"],
    method: "Season and grill to order. Rest 5 minutes. Serve with chips and gravy.", allergens: ["Milk"], dietary: ["Gluten free on request"] },
  { name: "Barramundi", folder: "Mains", portion: "1 portion", cost: 11.2, price: 36, stale: true, uses: ["SF220", "VG318", "VG310"],
    allergens: ["Fish"], dietaryFailed: true },
  { name: "Beef burger", folder: "Mains", portion: "1 burger", cost: 6.1, price: 26, uses: ["MT101", "BK512", "VG310"], allergens: ["Gluten", "Sesame"] },
  { name: "Fish and chips", folder: "Mains", portion: "1 portion", cost: 8.3, price: 28, uses: ["SF220", "VG318", "VG310"], allergens: ["Fish", "Gluten"] },
  { name: "Caesar salad", folder: "Starters", portion: "1 bowl", cost: 4.2, price: 19, uses: ["VG310", "MT114", "BK512"], allergens: ["Egg", "Fish", "Milk"] },
  { name: "Garlic bread", folder: "Starters", portion: "4 slices", cost: 1.3, price: 9, uses: ["BK512", "DY405"], allergens: ["Gluten", "Milk"], dietary: ["Vegetarian"] },
  { name: "Wedges", folder: "Starters", portion: "1 bowl", cost: 2.1, price: 13, uses: ["VG318", "DY405"], allergens: ["Milk"], dietary: ["Vegetarian"] },
  { name: "Sticky date pudding", folder: "Desserts", portion: "1 portion", cost: 2.6, price: 15, stale: true, uses: ["DY405", "BK512"] },
  { name: "Kids nuggets", folder: "Kids", portion: null, cost: 2.9, price: 14, uses: ["MT114", "VG318"], noDetails: true },
  { name: "House gravy", folder: "Sub-recipes", portion: "2 L batch", cost: 0.6, price: null, uses: ["DY405"],
    method: "Reduce stock by half, whisk in roux, season.", allergens: ["Gluten"], dietary: [] },
  { name: "Weekly special", folder: "Specials", portion: "1 portion", cost: null, price: 32, uses: [] },
  { name: "Lamb shank", folder: "Mains", portion: "1 shank", cost: 9.4, price: null, lastSold: { price: 34, daysAgo: 41 }, uses: ["VG318", "DY405"],
    method: "Braise 3 hours. Serve on mash.", allergens: ["Milk"], dietary: ["Gluten free"] },
];

const recipeId = (name: string) => 500 + RECIPES.findIndex(recipe => recipe.name === name);

export function demoRecipes(today = venueToday()): RecipeCosting[] {
  return RECIPES.map((recipe, index) => {
    const margin = recipe.cost !== null && recipe.price !== null ? round(recipe.price / 1.1 - recipe.cost) : null;
    const priceSource = recipe.price !== null ? "CURRENT" : recipe.lastSold ? "HISTORICAL" : "NONE";
    return {
      folderId: index + 10,
      capturedAt: `${addDays(today, recipe.stale ? -62 : -1)}T09:00:00Z`,
      costSource: recipe.cost === null ? "CTB catalogue only" : recipe.noDetails ? "CTB legacy import" : "CTB complete refresh",
      coverage: recipe.cost === null ? "DETAILS_MISSING" : recipe.noDetails ? "LEGACY" : "COMPLETE",
      stale: Boolean(recipe.stale),
      recipeId: 500 + index,
      name: recipe.name,
      folder: recipe.folder,
      portionSize: recipe.portion,
      costPerPortion: recipe.cost,
      actualCost: recipe.price === null ? null : recipe.cost,
      costGap: null,
      menuPrice: recipe.price,
      margin,
      gpPercent: margin !== null && recipe.price ? round((margin / (recipe.price / 1.1)) * 100, 1) : null,
      menuState: recipe.price === null ? "UNKNOWN" : "ON_MENU",
      priceSource,
      lastSoldPrice: recipe.lastSold?.price ?? null,
      lastSoldCost: recipe.lastSold ? recipe.cost : null,
      lastSoldDate: recipe.lastSold ? addDays(today, -recipe.lastSold.daysAgo) : null,
    };
  });
}

function composition(recipeId: number, today: string): RecipeComposition | null {
  const recipe = demoRecipes(today).find(candidate => candidate.recipeId === recipeId);
  const source = RECIPES[recipeId - 500];
  if (!recipe || recipe.costPerPortion === null || source.noDetails) return null;
  const usages = (source.subRecipes ?? []).map((name, index) => {
    const sub = demoRecipes(today).find(candidate => candidate.name === name)!;
    const cost = round((sub.costPerPortion ?? 0) * 0.5);
    return {
      lineId: 100 + index, recipeId: sub.recipeId, name: sub.name, quantity: 100, unitId: null, unit: "ml",
      originalPortionSize: 2000, originalUnitId: null, originalUnit: "ml", convertedQuantity: 0.05,
      sourceCostPerPortion: sub.costPerPortion, cost, costIncludingLabour: null, brokenLink: false,
    };
  });
  const forStock = recipe.costPerPortion - usages.reduce((sum, usage) => sum + usage.cost, 0);
  const parts = source.uses.map(code => ITEMS.find(item => item.code === code)!);
  const shares = parts.length === 1 ? [1] : parts.length === 2 ? [0.7, 0.3] : [0.55, 0.3, 0.15];
  const stocks = parts.map((item, index) => {
    const cost = round(forStock * shares[index]);
    return {
      lineId: index + 1, stockId: 1000 + index, stockCode: item.code, description: item.name, supplierName: item.supplier,
      supplierStockCode: null, quantity: round(cost / item.cost, 3), unitId: null, unit: item.unit, stockPackSize: 1,
      stockUnitId: null, stockUnit: item.unit, costPerPack: item.cost, cost, usablePercent: 100, wastagePercent: 0, brokenLink: false,
    };
  });
  const total = round([...stocks, ...usages].reduce((sum, line) => sum + (line.cost ?? 0), 0));
  return {
    definition: {
      header: {
        recipeId, name: recipe.name, folderId: recipe.folderId ?? null, active: true, locked: false, portionCount: 1, portionSize: 1,
        unitId: null, unit: "portion", totalCost: total, costPerPortion: recipe.costPerPortion, costPerPortionIncludingLabour: null,
        labourCost: null, sellingPriceIncludingGst: recipe.menuPrice, revenueExcludingGst: recipe.menuPrice === null ? null : round(recipe.menuPrice / 1.1),
        gst: recipe.menuPrice === null ? null : round(recipe.menuPrice / 11), foodCostPercent: null, grossProfit: recipe.margin,
        description: source.method ?? null, menuDescription: null, hints: null, preparationMinutes: null, productionItem: false, countableOnStocktake: false,
        videoUrl: null, recipeDate: null, createdByName: null, difficultyRating: null, barcode: null, stockCategoryId: null,
        foodCostLimit: null, foodCostLimitIncludingLabour: null,
      },
      stocks,
      usages,
      observedAt: recipe.capturedAt ?? `${today}T09:00:00Z`,
    },
    folderPath: [recipe.folder ?? "Recipes"],
    outlets: [],
    sourceComponentTotal: recipe.costPerPortion,
    calculatedTotal: total,
    difference: recipe.costPerPortion === null ? null : round(total - recipe.costPerPortion),
    issues: recipe.stale ? [`STALE_RECIPE:${recipeId}`] : [],
    stale: Boolean(recipe.stale),
  };
}

const ALLERGENS = ["Gluten", "Milk", "Egg", "Fish", "Shellfish", "Peanut", "Tree nut", "Sesame", "Soy"];
const DIETARY = ["Vegetarian", "Vegan", "Gluten free", "Gluten free on request"];

function choices(names: string[], selected: string[], field: string): RecipeField[] {
  return names.flatMap((name, index) => [
    { path: `data[${index}].${field}`, value: name, type: "TEXT" },
    { path: `data[${index}].isChecked`, value: String(selected.includes(name)), type: "BOOLEAN" },
  ]);
}

function recipeDetails(id: number, today: string): RecipeDetails | null {
  const source = RECIPES[id - 500];
  const recipe = demoRecipes(today).find(candidate => candidate.recipeId === id);
  if (!source || !recipe || source.noDetails) return null;
  const capturedAt = recipe.capturedAt ?? `${today}T09:00:00Z`;
  const evidence = (endpoint: string, at = capturedAt): RecipeEvidence => ({
    rawRecordId: null, sourceSystem: "CTB", fetcher: "ctb-recipe-definition", endpoint, sourceRecordRef: `recipe:${id}`,
    capturedAt: at, ingestionRunId: null, sha256: null,
  });
  const section = (name: string, endpoint: string, fields: RecipeField[], notice: string | null = null): RecipeSection =>
    ({ recipeId: id, section: name, successful: true, notice, fields, evidence: evidence(endpoint) });
  const sections: RecipeSection[] = [];
  if (recipe.costPerPortion !== null) {
    sections.push(section("HEADER", "/RecipeBook/GetRecipeByRecipeId", [
      { path: "recipeDesc", value: source.method ?? "", type: "TEXT" },
      { path: "recipeHandyHints", value: "", type: "TEXT" },
      { path: "isActive", value: "true", type: "BOOLEAN" },
    ]));
  }
  if (source.allergens) sections.push(section("ALLERGENS", "/Allergen/GetRecipeAllergens", choices(ALLERGENS, source.allergens, "allergenName")));
  if (source.dietary) sections.push(section("DIETARY", "/DietaryRequirement/GetRecipeDietaryRequirement", choices(DIETARY, source.dietary, "dietaryRequirementName")));
  if (recipe.costPerPortion !== null) {
    sections.push(section("LEGACY_COST", "/RecipeBook/SearchRecipes", [
      { path: "costPerPortion", value: String(recipe.costPerPortion), type: "NUMBER" },
      { path: "totalCost", value: String(recipe.costPerPortion), type: "NUMBER" },
    ], "Original legacy import; compare its capture time with the complete refresh"));
  }
  if (recipe.priceSource !== "NONE") {
    sections.push(section("POS_PRICE_INPUT", "lightspeed:sale-items", [
      { path: "menuPrice", value: recipe.menuPrice === null ? null : String(recipe.menuPrice), type: "NUMBER" },
      { path: "actualCost", value: recipe.actualCost === null ? null : String(recipe.actualCost), type: "NUMBER" },
      { path: "lastSoldPrice", value: recipe.lastSoldPrice === null ? null : String(recipe.lastSoldPrice), type: "NUMBER" },
      { path: "lastSoldDate", value: recipe.lastSoldDate, type: "TEXT" },
    ], "Sold-price/cost input, matched by the existing name association and modal-value calculation; not a verified current menu price"));
  }
  const parents = RECIPES.filter(candidate => candidate.subRecipes?.includes(source.name));
  return {
    recipeId: id,
    name: source.name,
    costSelection: recipe.costPerPortion === null
      ? "No complete Cooking the Books composition received; no cost selected"
      : "Latest complete Cooking the Books composition; source figures remain separate from POS inputs",
    sections,
    latestAttempts: source.dietaryFailed ? [{
      recipeId: id, section: "DIETARY", successful: false, notice: "Latest collection failed; no dietary observation available",
      fields: [], evidence: evidence("/DietaryRequirement/GetRecipeDietaryRequirement", `${addDays(today, -1)}T02:00:00Z`),
    }] : [],
    usedIn: parents.map(parent => ({ recipeId: recipeId(parent.name), name: parent.name, available: true })),
    uses: (source.subRecipes ?? []).map(name => ({ recipeId: recipeId(name), name, available: true })),
    compositionSources: recipe.costPerPortion === null ? [] : [evidence("/RecipeBook/GetRecipeByRecipeId")],
    collection: { source: "CTB", connector: "ctb-recipes", lastRunAt: `${addDays(today, -1)}T02:00:00Z`, status: "SUCCEEDED" },
    collectionEnabled: true,
    freshnessLimitSeconds: 36 * 60 * 60,
  };
}

function page<T>(items: T[], index: number, size: number): DataPage<T> {
  return { items: items.slice(index * size, index * size + size), total: items.length, page: index, size };
}

export function createDemoStockApi(today = venueToday()): StockApi {
  return {
    async getInventorySummary(from, to): Promise<InventorySummary> {
      const purchases = invoicesBetween(from, to, today).flatMap(invoice => invoice.lines).reduce((sum, line) => sum + line.lineTotal, 0);
      const wastage = demoWastageLines(from, to, today).flatMap(line => line.lineValue === null ? [] : [line.lineValue]);
      return {
        from, to,
        purchases: purchases ? round(purchases) : null,
        wastage: wastage.length ? round(wastage.reduce((sum, value) => sum + value, 0)) : null,
        foodCostPercent: null,
        notices: [NOTICE, "Food cost % unavailable: needs valued opening and closing stock."],
      };
    },
    async getInventoryLines(from, to): Promise<InventoryLineBreakdown> {
      const invoices = invoicesBetween(from, to, today);
      return {
        from, to,
        unitCostByUom: [],
        cogsBySupplier: SUPPLIERS.map(supplier => {
          const lines = invoices.filter(invoice => invoice.summary.supplierName === supplier).flatMap(invoice => invoice.lines);
          return {
            supplier, lineTotal: lines.length ? round(lines.reduce((sum, line) => sum + line.lineTotal, 0)) : null, wetAmount: null,
            notices: ["Known ex-tax invoice-line purchases; external source coverage is unverified",
              ...supplier === SUPPLIERS[SUPPLIERS.length - 1] ? ["Incomplete: some attributed invoice lines have no recorded amount"] : []],
          };
        }).filter(row => row.lineTotal !== null),
      };
    },
    async getWastage(from, to): Promise<WastagePage> {
      return { from, to, lines: demoWastageLines(from, to, today), truncated: false, notices: [NOTICE] };
    },
    async getStocktakes(from, to): Promise<StocktakeList> {
      return { from, to, stocktakes: stocktakeDates(from, to, today).map(date => stocktakeHeader(date, today)).reverse(), truncated: false, notices: [NOTICE] };
    },
    async getActualCogs(from, to): Promise<ActualCogs> {
      return demoActualCogs(from, to, today);
    },
    async getStockVariance(from, to): Promise<StockVariance> {
      return demoStockVariance(from, to, today);
    },
    async getStocktakeLines(stocktakeId): Promise<StocktakeLines> {
      return { stocktakeId, lines: demoStocktakeLines(stocktakeId), truncated: false, notices: [NOTICE] };
    },
    async listInvoices(filter: InvoiceFilter, index, size) {
      const from = filter.from ?? addDays(today, -365);
      const to = filter.to ?? addDays(today, -1);
      const needle = filter.supplier?.trim().toLowerCase();
      const items = invoicesBetween(from, to, today).map(invoice => invoice.summary)
        .filter(invoice => !needle || invoice.supplierName.toLowerCase().includes(needle) || invoice.invoiceNumber.toLowerCase().includes(needle));
      return page(items, index, size);
    },
    async getInvoice(invoiceNumber) {
      return detail(findInvoice(invoice => invoice.summary.invoiceNumber === invoiceNumber, today));
    },
    async getInvoiceById(invoiceId) {
      return detail(findInvoice(invoice => invoice.summary.invoiceId === invoiceId, today));
    },
    async getInvoiceDocuments(invoiceId) {
      return demoDocuments(findInvoice(invoice => invoice.summary.invoiceId === invoiceId, today));
    },
    async getInvoiceDocumentPdf(invoiceId, documentId, disposition) {
      const invoice = findInvoice(candidate => candidate.summary.invoiceId === invoiceId, today);
      const document = demoDocuments(invoice).find(candidate => candidate.documentId === documentId);
      if (!document) throw new ApiError("NOT_FOUND", "Document not found.", undefined, undefined, { status: 404, kind: "http" });
      const { supplierName, invoiceNumber, invoiceDate, totalAmount } = invoice.summary;
      const bytes = demoPdf([
        `DEMO invoice ${invoiceNumber}`,
        supplierName,
        `Dated ${invoiceDate}`,
        totalAmount === null ? "Total not captured" : `Total incl. GST $${totalAmount.toFixed(2)}`,
        `Source document ${document.filename}`,
      ]);
      return {
        body: new Blob([bytes]).stream(),
        contentType: "application/pdf",
        contentDisposition: `${disposition}; filename="${document.filename}"`,
        contentLength: String(bytes.byteLength),
      };
    },
    async listInvoiceFlags(): Promise<InvoiceIngestFlag[]> {
      const recent = invoicesBetween(addDays(today, -28), addDays(today, -1), today);
      const flags: InvoiceIngestFlag[] = recent
        .filter(invoice => !invoice.summary.hasPdf || invoice.summary.totalAmount === null)
        .map(invoice => ({
          flagType: invoice.summary.hasPdf ? "INVOICE_EXPORT_INCOMPLETE" : "MISSING_PDF",
          invoiceNumber: invoice.summary.invoiceNumber,
          pdfFilename: null,
          stockCode: null,
          detail: invoice.summary.hasPdf ? "no header total; cannot reconcile" : "no PDF filename in CSV",
          occurredAt: `${invoice.summary.invoiceDate}T08:00:00Z`,
        }));
      const withPdf = recent.find(invoice => invoice.summary.hasPdf && invoice.summary.totalAmount !== null && invoice.lines.length);
      if (withPdf) {
        const { invoiceNumber, invoiceDate } = withPdf.summary;
        const pdf = `${invoiceNumber.toLowerCase()}.pdf`;
        flags.push(
          { flagType: "PDF_ONLY_LINE", invoiceNumber, pdfFilename: pdf, stockCode: withPdf.lines[0].stockCode, detail: withPdf.lines[0].productNameKey, occurredAt: `${invoiceDate}T09:30:00Z` },
          { flagType: "INVOICE_AMOUNT_BASIS_UNVERIFIED", invoiceNumber, pdfFilename: pdf, stockCode: null,
            detail: "Source discount or line amount basis requires review; original amounts retained, no automatic balancing or PDF convergence", occurredAt: `${invoiceDate}T09:30:00Z` },
          { flagType: "PDF_CSV_MISMATCH", invoiceNumber, pdfFilename: pdf, stockCode: withPdf.lines[0].stockCode,
            detail: "PDF quantity differs from the export", occurredAt: `${invoiceDate}T09:30:00Z` },
        );
      }
      flags.push({ flagType: "AMBIGUOUS_PDF", invoiceNumber: null, pdfFilename: `scan-${addDays(today, -2)}.pdf`, stockCode: null,
        detail: "PDF not linked to any invoice in the CTB export (PDF invoice number: unreadable)", occurredAt: `${addDays(today, -2)}T07:15:00Z` });
      return flags;
    },
    async getRecipes() {
      return demoRecipes(today);
    },
    async getRecipeComposition(recipeId) {
      return composition(recipeId, today);
    },
    async getRecipeDetails(recipeId) {
      return recipeDetails(recipeId, today);
    },
  };
}
