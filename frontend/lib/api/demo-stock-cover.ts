import { ApiError } from "./errors";
import type { StockCoverDay, StockCoverForecast, StockCoverItem, StockCoverLoss, StockCoverOpenOrder, StockCoverSaleItem, StockCoverStatus } from "./types";

const MAX_HORIZON = 14;

interface Fixture {
  stockCode: string; description: string; supplierName: string | null; packSize: number; packUnit: string;
  volumeUsed: number; volumeUnit: "l" | "kg"; saleItems: StockCoverSaleItem[];
  counted: number | null; received: number | null; used: number | null;
  weekday: number[] | null;
  deliveries?: Record<number, number>;
  openOrder?: { daysAgo: number; orderNo: string; status: string; total: number | null };
  measured?: { percent: number; used: number; poured: number };
  lossNote?: string;
}

const FIXTURES: Fixture[] = [
  { stockCode: "87882", description: "Carlton Draught Keg", supplierName: "CUB", packSize: 50, packUnit: "l", volumeUsed: 870.4, volumeUnit: "l",
    saleItems: [{ name: "Pint - Carlton Draught", serves: 1112 }, { name: "Pot - Carlton Draught", serves: 498 }, { name: "Jug - Carlton Draught", serves: 133 }],
    counted: 3.6, received: 2, used: 1.35, weekday: [0.22, 0.22, 0.26, 0.31, 0.46, 0.58, 0.41],
    measured: { percent: 1.1, used: 270.6, poured: 267.6 },
    openOrder: { daysAgo: 3, orderNo: "17874021", status: "WAIT_FOR_PDF_INV", total: 6963.66 } },
  { stockCode: "87910", description: "Great Northern Original Keg", supplierName: "CUB", packSize: 50, packUnit: "l", volumeUsed: 512.6, volumeUnit: "l",
    saleItems: [{ name: "Pint - Great Northern", serves: 690 }, { name: "Pot - Great Northern", serves: 377 }],
    counted: 4.2, received: 2, used: 0.8, weekday: [0.12, 0.12, 0.14, 0.17, 0.26, 0.33, 0.24], deliveries: { 6: 2 },
    measured: { percent: 9.1, used: 117.1, poured: 106.5 },
    openOrder: { daysAgo: 3, orderNo: "17874021", status: "WAIT_FOR_PDF_INV", total: 6963.66 } },
  { stockCode: "TW-SAV30", description: "Tap Wine Sauvignon Blanc Keg", supplierName: "Paramount Liquor", packSize: 30, packUnit: "l", volumeUsed: 204.3, volumeUnit: "l",
    saleItems: [{ name: "Glass - Sauvignon Blanc 150 ml", serves: 1108 }, { name: "Carafe - Sauvignon Blanc 500 ml", serves: 76 }],
    counted: 2.4, received: 1, used: 0.5, weekday: [0.08, 0.08, 0.1, 0.12, 0.17, 0.2, 0.15] },
  { stockCode: "CHIP10", description: "Chip Supa Crunch 10mm", supplierName: "Sealane Food Services", packSize: 12.5, packUnit: "kg", volumeUsed: 187.5, volumeUnit: "kg",
    saleItems: [{ name: "Bowl of Chips", serves: 640 }, { name: "Chicken Parma (chips side)", serves: 455 }, { name: "Fish & Chips", serves: 212 }],
    counted: 3, received: 2, used: 1.4, weekday: [0.17, 0.17, 0.19, 0.22, 0.3, 0.36, 0.28], deliveries: { 2: 4, 9: 4 },
    measured: { percent: 4.2, used: 41.6, poured: 39.9 } },
  { stockCode: "COOP50", description: "Coopers Pale Ale Keg", supplierName: "Coopers Brewery", packSize: 50, packUnit: "l", volumeUsed: 166.2, volumeUnit: "l",
    saleItems: [{ name: "Pint - Coopers Pale", serves: 241 }, { name: "Pot - Coopers Pale", serves: 102 }],
    counted: 2, received: 0, used: 0.4, weekday: null,
    lossNote: "Stocktakes and invoices show 31 packs used against 12.4 poured, which is not plausible (check invoices and stock codes)" },
  { stockCode: "GUIN50", description: "Guinness Draught Keg", supplierName: "Diageo", packSize: 50, packUnit: "l", volumeUsed: 98.7, volumeUnit: "l",
    saleItems: [{ name: "Pint - Guinness", serves: 173 }],
    counted: 1.8, received: 1, used: 0.25, weekday: [0.03, 0.03, 0.03, 0.04, 0.06, 0.08, 0.06] },
  { stockCode: "BRISK", description: "Beef Brisket", supplierName: "Victorian Meats", packSize: 1, packUnit: "kg", volumeUsed: 84.0, volumeUnit: "kg",
    saleItems: [{ name: "Smoked Brisket Roll", serves: 210 }, { name: "Brisket Plate", serves: 98 }],
    counted: null, received: 8, used: 6.1, weekday: [1.2, 1.2, 1.3, 1.5, 2.0, 2.4, 1.8], deliveries: { 3: 10 },
    lossNote: "Not counted under this stock code in both stocktakes" },
  { stockCode: "VOD700", description: "Smirnoff Red Vodka", supplierName: "Paramount Liquor", packSize: 0.7, packUnit: "l", volumeUsed: 31.5, volumeUnit: "l",
    saleItems: [{ name: "Vodka 30 ml", serves: 702 }, { name: "Vodka Double 60 ml", serves: 168 }, { name: "Espresso Martini", serves: 61 }],
    counted: 4.4, received: 0, used: 2.1, weekday: [0.55, 0.55, 0.6, 0.7, 1.0, 1.25, 0.8] },
  { stockCode: "OIL20", description: "Canola Fry Oil", supplierName: "Sealane Food Services", packSize: 20, packUnit: "l", volumeUsed: 28.0, volumeUnit: "l",
    saleItems: [{ name: "Bowl of Chips", serves: 640 }, { name: "Salt & Pepper Squid", serves: 188 }],
    counted: 1.5, received: 1, used: 0.6, weekday: [0.02, 0.02, 0.02, 0.03, 0.04, 0.04, 0.03], deliveries: { 2: 2 } },
  { stockCode: "MOZZ2", description: "Shredded Mozzarella", supplierName: null, packSize: 2, packUnit: "kg", volumeUsed: 22.4, volumeUnit: "kg",
    saleItems: [{ name: "Chicken Parma", serves: 455 }, { name: "Margherita Pizza", serves: 112 }],
    counted: 3.5, received: 0, used: 1.0, weekday: [0.18, 0.18, 0.2, 0.24, 0.32, 0.38, 0.3] },
];

function localIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(iso: string, offset: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

function buildDays(f: Fixture, onHand: number | null, asOf: string, horizon: number): StockCoverDay[] {
  const days: StockCoverDay[] = [];
  let expected = onHand;
  for (let i = 0; i < horizon; i++) {
    const date = addDays(asOf, i);
    const deliveries = f.deliveries?.[i] ?? 0;
    const median = f.weekday ? f.weekday[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7] : null;
    const forecast = median === null ? null : round3(median);
    days.push({
      date, forecastPacks: forecast,
      lowPacks: forecast === null ? null : round3(forecast * 0.78), highPacks: forecast === null ? null : round3(forecast * 1.27),
      deliveriesPacks: deliveries,
      expectedOnHandPacks: expected === null ? null : round3(expected),
      shortfall: forecast !== null && expected !== null && forecast > expected + deliveries,
    });
    expected = expected === null || forecast === null ? null : expected + deliveries - forecast;
  }
  return days;
}

const RECIPE_ALLOWANCE_PERCENT = 3;

function lossFor(f: Fixture, from: string, to: string): StockCoverLoss {
  const percent = f.measured?.percent ?? RECIPE_ALLOWANCE_PERCENT;
  const perPack = round3((percent / 100) * f.packSize);
  return f.measured
    ? { source: "MEASURED", lossPercent: percent, lossPerPack: perPack, lossUnit: f.volumeUnit, measuredFrom: from, measuredTo: to,
        countedUsePacks: f.measured.used, pouredPacks: f.measured.poured, note: null }
    : { source: "RECIPE", lossPercent: percent, lossPerPack: perPack, lossUnit: f.volumeUnit, measuredFrom: null, measuredTo: null,
        countedUsePacks: null, pouredPacks: null, note: f.lossNote ?? "Not counted under this stock code in both stocktakes" };
}

function statusFor(f: Fixture, days: StockCoverDay[], orders: StockCoverOpenOrder[]): StockCoverStatus {
  if (f.counted === null) return "NO_COUNT";
  if (f.weekday === null) return "NO_FORECAST";
  if (!days.some(d => d.shortfall)) return "OK";
  return orders.length ? "SHORTFALL_OPEN_ORDER" : "SHORTFALL";
}

export function demoStockCover(horizonDays: number = MAX_HORIZON, today: Date = new Date()): StockCoverForecast {
  if (!Number.isInteger(horizonDays) || horizonDays < 1 || horizonDays > MAX_HORIZON) {
    throw new ApiError("VALIDATION_FAILED", `horizonDays must be between 1 and ${MAX_HORIZON}`);
  }
  const asOf = localIso(today);
  const stocktakeDate = addDays(asOf, -4);
  const items: StockCoverItem[] = FIXTURES.map((f, index) => {
    const onHand = f.counted === null || f.received === null || f.used === null ? null : round3(f.counted + f.received - f.used);
    const days = buildDays(f, onHand, asOf, horizonDays);
    const orders: StockCoverOpenOrder[] = f.openOrder
      ? [{ orderNo: f.openOrder.orderNo, orderDate: addDays(asOf, -f.openOrder.daysAgo), status: f.openOrder.status, total: f.openOrder.total }]
      : [];
    return {
      rank: index + 1, stockCode: f.stockCode, description: f.description, supplierName: f.supplierName,
      packSize: f.packSize, packUnit: f.packUnit, volumeUsed: f.volumeUsed, volumeUnit: f.volumeUnit, saleItems: f.saleItems,
      countedPacks: f.counted, receivedSinceCountPacks: f.received, usedSinceCountPacks: f.used, onHandTodayPacks: onHand,
      days, firstShortfallDate: days.find(d => d.shortfall)?.date ?? null,
      status: statusFor(f, days, orders), openOrders: orders, loss: lossFor(f, addDays(stocktakeDate, -119), stocktakeDate),
    };
  });
  return {
    asOf, horizonDays, maxHorizonDays: MAX_HORIZON, modelVersion: "timesfm-3.0",
    rankingFrom: addDays(asOf, -56), rankingTo: addDays(asOf, -1),
    stocktakeId: 47, stocktakeDate, items,
    notices: [
      "Demo data: illustrative stock cover, not this venue's figures.",
      "Cooking the Books stock orders carry no line quantities; open orders are shown per supplier only and are not added to expected stock on hand.",
      "Coopers Pale Ale Keg: fewer than 28 days of usage history, so no forecast was produced.",
      "Beef Brisket: not in the latest complete stocktake, so stock on hand is unknown.",
    ],
  };
}
