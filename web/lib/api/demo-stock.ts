import "server-only";
import { addDays, venueToday, weekOf } from "@/lib/url-state/period";
import { demoUncostedWastageDay, demoWastageValue } from "./demo-reporting";
import { demoPdf } from "./demo-pdf";
import { ApiError } from "./errors";
import type {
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
  SalesNature,
  StockApi,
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
  const last = addDays(weekOf(today).start, -1);
  const dates: string[] = [];
  for (let sunday = addDays(weekOf(from).start, 6); sunday <= to && sunday <= last; sunday = addDays(sunday, 7)) {
    if (sunday >= from) dates.push(sunday);
  }
  return dates;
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

function stocktakeHeader(date: string): StocktakeHeader {
  const id = demoStocktakeId(date);
  const lines = demoStocktakeLines(id);
  const known = lines.flatMap(line => line.lineValue === null ? [] : [line.lineValue]);
  return {
    sourceSystem: "CTB",
    stocktakeId: id,
    date,
    description: isSpotCheck(date) ? "Spot check" : "Weekly count",
    outletName: "Goldy's",
    sourceTotalValue: round(known.reduce((sum, value) => sum + value, 0)),
    partial: isSpotCheck(date) ? false : null,
    locked: false,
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

const RECIPES: { name: string; folder: string; cost: number | null; price: number | null; stale?: boolean; uses: string[] }[] = [
  { name: "Chicken parma", folder: "Mains", cost: 7.4, price: 29, uses: ["MT114", "VG318", "VG310"] },
  { name: "Rump steak 300g", folder: "Mains", cost: 12.9, price: 38, uses: ["MT101", "VG318", "DY405"] },
  { name: "Barramundi", folder: "Mains", cost: 11.2, price: 36, stale: true, uses: ["SF220", "VG318", "VG310"] },
  { name: "Beef burger", folder: "Mains", cost: 6.1, price: 26, uses: ["MT101", "BK512", "VG310"] },
  { name: "Fish and chips", folder: "Mains", cost: 8.3, price: 28, uses: ["SF220", "VG318", "VG310"] },
  { name: "Caesar salad", folder: "Starters", cost: 4.2, price: 19, uses: ["VG310", "MT114", "BK512"] },
  { name: "Garlic bread", folder: "Starters", cost: 1.3, price: 9, uses: ["BK512", "DY405"] },
  { name: "Wedges", folder: "Starters", cost: 2.1, price: 13, uses: ["VG318", "DY405"] },
  { name: "Sticky date pudding", folder: "Desserts", cost: 2.6, price: 15, stale: true, uses: ["DY405", "BK512"] },
  { name: "Kids nuggets", folder: "Kids", cost: 2.9, price: 14, uses: ["MT114", "VG318"] },
  { name: "House gravy", folder: "Sub-recipes", cost: 0.6, price: null, uses: ["DY405"] },
  { name: "Weekly special", folder: "Specials", cost: null, price: 32, uses: [] },
];

export function demoRecipes(today = venueToday()): RecipeCosting[] {
  return RECIPES.map((recipe, index) => {
    const margin = recipe.cost !== null && recipe.price !== null ? round(recipe.price / 1.1 - recipe.cost) : null;
    return {
      folderId: index + 10,
      capturedAt: `${addDays(today, recipe.stale ? -62 : -3)}T09:00:00Z`,
      costSource: "CTB",
      coverage: recipe.cost === null ? "NONE" : "FULL",
      stale: Boolean(recipe.stale),
      recipeId: 500 + index,
      name: recipe.name,
      folder: recipe.folder,
      portionSize: "1 portion",
      costPerPortion: recipe.cost,
      actualCost: recipe.cost,
      costGap: null,
      menuPrice: recipe.price,
      margin,
      gpPercent: margin !== null && recipe.price ? round((margin / (recipe.price / 1.1)) * 100, 1) : null,
      menuState: recipe.price === null ? "NOT_ON_MENU" : "ON_MENU",
      priceSource: recipe.price === null ? "NONE" : "LIGHTSPEED",
      lastSoldPrice: recipe.price,
      lastSoldCost: recipe.cost,
      lastSoldDate: recipe.price === null ? null : addDays(today, -1),
    };
  });
}

function composition(recipeId: number, today: string): RecipeComposition | null {
  const recipe = demoRecipes(today).find(candidate => candidate.recipeId === recipeId);
  if (!recipe || recipe.costPerPortion === null) return null;
  const parts = RECIPES[recipeId - 500].uses.map(code => ITEMS.find(item => item.code === code)!);
  const shares = parts.length === 1 ? [1] : parts.length === 2 ? [0.7, 0.3] : [0.55, 0.3, 0.15];
  const stocks = parts.map((item, index) => {
    const cost = round(recipe.costPerPortion! * shares[index]);
    return {
      lineId: index + 1, stockId: 1000 + index, stockCode: item.code, description: item.name, supplierName: item.supplier,
      supplierStockCode: null, quantity: round(cost / item.cost, 3), unitId: null, unit: item.unit, stockPackSize: 1,
      stockUnitId: null, stockUnit: item.unit, costPerPack: item.cost, cost, usablePercent: 100, wastagePercent: 0, brokenLink: false,
    };
  });
  const total = round(stocks.reduce((sum, stock) => sum + (stock.cost ?? 0), 0));
  return {
    definition: {
      header: {
        recipeId, name: recipe.name, folderId: recipe.folderId ?? null, active: true, locked: false, portionCount: 1, portionSize: 1,
        unitId: null, unit: "portion", totalCost: total, costPerPortion: recipe.costPerPortion, costPerPortionIncludingLabour: null,
        labourCost: null, sellingPriceIncludingGst: recipe.menuPrice, revenueExcludingGst: recipe.menuPrice === null ? null : round(recipe.menuPrice / 1.1),
        gst: recipe.menuPrice === null ? null : round(recipe.menuPrice / 11), foodCostPercent: null, grossProfit: recipe.margin,
        description: null, menuDescription: null, hints: null, preparationMinutes: null, productionItem: false, countableOnStocktake: false,
        videoUrl: null, recipeDate: null, createdByName: null, difficultyRating: null, barcode: null, stockCategoryId: null,
        foodCostLimit: null, foodCostLimitIncludingLabour: null,
      },
      stocks,
      usages: [],
      observedAt: recipe.capturedAt ?? `${today}T09:00:00Z`,
    },
    folderPath: [recipe.folder ?? "Recipes"],
    outlets: [],
    sourceComponentTotal: recipe.costPerPortion,
    calculatedTotal: total,
    difference: recipe.costPerPortion === null ? null : round(total - recipe.costPerPortion),
    issues: [],
    stale: Boolean(recipe.stale),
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
      return { from, to, stocktakes: stocktakeDates(from, to, today).map(stocktakeHeader).reverse(), truncated: false, notices: [NOTICE] };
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
  };
}
