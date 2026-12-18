import "server-only";
import { sortRows, type SortValue } from "@/components/tables/sort";
import { addDays, venueToday } from "@/lib/url-state/period";
import { demoNetSales } from "./demo-reporting";
import type {
  DataPage,
  DeletedSaleDay,
  DeletedSaleRow,
  PaymentRow,
  RecordFilter,
  RecordSort,
  SalesApi,
  SaleItemMix,
  SaleItemRow,
  TopSellersResult,
} from "./types";

interface MenuItem { name: string; category: string; price: number; weight: number }

const FOOD_SHARE = 0.42;
const BEV_SHARE = 0.55;
const AVERAGE_SALE = 85;
const STAFF = ["Mia", "Jack", "Olivia", "Noah", "Charlotte", "Liam"];
const REGISTERS = ["Front bar", "Bistro", "Beer garden"];
const CUSTOMERS = ["Bowls club", "Footy club", "J. Nguyen"];

const FOOD_MENU: MenuItem[] = [
  { name: "Chicken parma", category: "Parmas", price: 29, weight: 14 },
  { name: "Ham & pineapple parma", category: "Parmas", price: 31, weight: 5 },
  { name: "300g scotch fillet", category: "Steaks", price: 46, weight: 7 },
  { name: "250g rump", category: "Steaks", price: 36, weight: 6 },
  { name: "Fish and chips", category: "Mains", price: 28, weight: 8 },
  { name: "Beef burger", category: "Mains", price: 25, weight: 9 },
  { name: "Pumpkin risotto", category: "Mains", price: 27, weight: 3 },
  { name: "Margherita pizza", category: "Pizza", price: 22, weight: 5 },
  { name: "Pepperoni pizza", category: "Pizza", price: 24, weight: 5 },
  { name: "Bowl of chips", category: "Snacks", price: 11, weight: 12 },
  { name: "Salt and pepper squid", category: "Snacks", price: 18, weight: 6 },
  { name: "Sticky date pudding", category: "Desserts", price: 14, weight: 3 },
];

const BEV_MENU: MenuItem[] = [
  { name: "Carlton Draught pot", category: "Tap beer", price: 7.5, weight: 16 },
  { name: "Carlton Draught pint", category: "Tap beer", price: 12, weight: 14 },
  { name: "Balter XPA pint", category: "Tap beer", price: 14, weight: 9 },
  { name: "Stone & Wood pint", category: "Tap beer", price: 14, weight: 7 },
  { name: "Corona", category: "Packaged beer", price: 11, weight: 6 },
  { name: "House sauvignon blanc", category: "Wine", price: 12, weight: 8 },
  { name: "House shiraz", category: "Wine", price: 12, weight: 5 },
  { name: "Prosecco", category: "Wine", price: 13, weight: 4 },
  { name: "Bundaberg rum & cola", category: "Spirits", price: 13, weight: 6 },
  { name: "Aperol spritz", category: "Cocktails", price: 17, weight: 5 },
  { name: "Lemon lime bitters", category: "Soft drinks", price: 6, weight: 6 },
  { name: "Coke", category: "Soft drinks", price: 5.5, weight: 5 },
];

const MENU = [...FOOD_MENU, ...BEV_MENU];

function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

function datesOf(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function pick(menu: MenuItem[], seed: number): MenuItem {
  const total = menu.reduce((sum, item) => sum + item.weight, 0);
  let left = seed * total;
  for (const item of menu) {
    left -= item.weight;
    if (left < 0) return item;
  }
  return menu.at(-1)!;
}

function itemShare(menu: MenuItem[], item: MenuItem): number {
  return (item.price * item.weight) / menu.reduce((sum, entry) => sum + entry.price * entry.weight, 0);
}

function itemAmounts(date: string, today: string): { item: MenuItem; amount: number; quantity: number }[] {
  const net = demoNetSales(date, today);
  if (net === null) return [];
  return MENU.map(item => {
    const food = FOOD_MENU.includes(item);
    const jitter = 0.85 + hash(`${date}${item.name}`) * 0.3;
    const amount = net * (food ? FOOD_SHARE : BEV_SHARE) * 1.1 * itemShare(food ? FOOD_MENU : BEV_MENU, item) * jitter;
    return { item, amount: round2(amount), quantity: Math.max(1, Math.round(amount / item.price)) };
  });
}

export function demoSalesRung(date: string, today = venueToday()): number | null {
  const amounts = itemAmounts(date, today);
  return amounts.length ? round2(amounts.reduce((sum, row) => sum + row.amount, 0)) : null;
}

export function demoSaleItemMix(from: string, to: string, today = venueToday()): SaleItemMix[] {
  return datesOf(from, to).flatMap(date => {
    const byCategory = new Map<string, { quantity: number; amount: number }>();
    for (const { item, amount, quantity } of itemAmounts(date, today)) {
      const entry = byCategory.get(item.category) ?? { quantity: 0, amount: 0 };
      byCategory.set(item.category, { quantity: entry.quantity + quantity, amount: entry.amount + amount });
    }
    return [...byCategory].map(([categoryName, entry]) => ({
      tradingDate: date, categoryName, quantity: entry.quantity, amount: round2(entry.amount), hasConflict: false,
    }));
  });
}

export function demoTopSellers(from: string, to: string, limit: number, today = venueToday()): TopSellersResult {
  const totals = new Map<string, { quantity: number; amount: number }>();
  const dates = datesOf(from, to);
  const observed: string[] = [];
  const absent: string[] = [];
  for (const date of dates) {
    const amounts = itemAmounts(date, today);
    if (!amounts.length) {
      if (date < today) absent.push(date);
      continue;
    }
    observed.push(date);
    for (const { item, amount, quantity } of amounts) {
      const entry = totals.get(item.name) ?? { quantity: 0, amount: 0 };
      totals.set(item.name, { quantity: entry.quantity + quantity, amount: entry.amount + amount });
    }
  }
  const items = [...totals]
    .map(([name, entry]) => ({ name, quantitySold: entry.quantity, amount: round2(entry.amount), hasConflict: false }))
    .sort((a, b) => b.quantitySold - a.quantitySold)
    .slice(0, limit);
  return {
    items,
    notices: ["DEMO data."],
    coverage: { from, to, observedDates: observed, unresolvedDates: [], absentDates: absent, expectedTradingPopulationKnown: true },
  };
}

function salesOn(date: string, today: string): number {
  const net = demoNetSales(date, today);
  return net === null ? 0 : Math.round(net / AVERAGE_SALE);
}

function saleNumber(date: string, index: number): string {
  return `${date.replaceAll("-", "").slice(2)}-${String(index + 1).padStart(3, "0")}`;
}

function parseSaleNumber(value: string): { date: string; index: number } | null {
  const match = /^(\d{2})(\d{2})(\d{2})-(\d{3})$/.exec(value);
  if (!match) return null;
  return { date: `20${match[1]}-${match[2]}-${match[3]}`, index: Number(match[4]) - 1 };
}

function lineCount(date: string, index: number): number {
  return 1 + Math.floor(hash(`n${saleNumber(date, index)}`) * 4);
}

function linesOf(date: string, index: number): SaleItemRow[] {
  const number = saleNumber(date, index);
  const count = lineCount(date, index);
  const staff = STAFF[Math.floor(hash(`s${number}`) * STAFF.length)];
  const register = REGISTERS[Math.floor(hash(`r${number}`) * REGISTERS.length)];
  const table = hash(`t${number}`) < 0.6 ? String(1 + Math.floor(hash(`tn${number}`) * 40)) : null;
  const closed = closedAt(number);
  return Array.from({ length: count }, (_, line) => {
    const seed = hash(`${number}:${line}`);
    const item = pick(seed < 0.45 ? FOOD_MENU : BEV_MENU, hash(`i${number}:${line}`));
    const quantity = 1 + Math.floor(hash(`q${number}:${line}`) * (FOOD_MENU.includes(item) ? 2 : 3));
    const amount = round2(item.price * quantity);
    return {
      tradingDate: date,
      saleNumber: number,
      receiptLineId: `${number}:${line + 1}`,
      itemName: item.name,
      categoryName: item.category,
      quantitySold: quantity,
      amount,
      soldPriceIncTax: item.price,
      totalTax: round2(amount / 11),
      orderType: table ? "Table" : "Bar",
      staffName: staff,
      registerName: register,
      tableNumber: table,
      productNumber: String(1001 + MENU.indexOf(item)),
      sku: hash(`sku${item.name}`) < 0.2 ? null : `GL-${String(1001 + MENU.indexOf(item))}`,
      costIncTax: hash(`c${item.name}`) < 0.25 ? null : round2(amount * (FOOD_MENU.includes(item) ? 0.32 : 0.28)),
      saleType: "SALE",
      receiptAssociation: hash(`ra${number}`) < 0.9 ? "RECEIPT_GROUP" : "MAPPING_MISSING",
      saleClosedTenMinuteTime: closed,
    };
  });
}

function closedAt(number: string): string | null {
  if (hash(`cl${number}`) < 0.05) return null;
  const minutes = 11 * 60 + Math.floor(hash(`ct${number}`) * 72) * 10;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`;
}

function paymentOf(date: string, index: number): PaymentRow {
  const number = saleNumber(date, index);
  const total = round2(linesOf(date, index).reduce((sum, line) => sum + Number(line.amount), 0));
  const kind = hash(`p${number}`);
  const type = kind < 0.71 ? "Card" : kind < 0.85 ? "Cash" : kind < 0.92 ? "Amex" : kind < 0.97 ? "Gift card" : "Account";
  return {
    tradingDate: date,
    saleNumber: number,
    paymentTypeName: type,
    paymentTypeCode: type.toUpperCase().replace(" ", "_"),
    lspayPaymentMode: type === "Card" || type === "Amex" ? "INTEGRATED" : null,
    reconciled: hash(`rec${number}`) < 0.97 ? "Yes" : "No",
    amount: total,
    tip: hash(`tip${number}`) < 0.08 ? 5 : 0,
    tendered: type === "Cash" ? Math.ceil(total / 10) * 10 : total,
    surcharge: type === "Amex" ? round2(total * 0.015) : 0,
    paymentCount: hash(`pc${number}`) < 0.1 ? 2 : 1,
    registerName: linesOf(date, index)[0].registerName,
    staffName: linesOf(date, index)[0].staffName,
    customerName: type === "Account" ? CUSTOMERS[Math.floor(hash(`cu${number}`) * CUSTOMERS.length)] : null,
  };
}

function deletedOn(date: string, today: string): DeletedSaleRow[] {
  if (demoNetSales(date, today) === null) return [];
  const count = Math.floor(hash(`d${date}`) * 3);
  return Array.from({ length: count }, (_, index) => {
    const number = `${date.replaceAll("-", "").slice(2)}-D${index + 1}`;
    const incTax = round2(12 + hash(`v${number}`) * 70);
    const table = hash(`o${number}`) < 0.5;
    return {
      tradingDate: date,
      saleNumber: number,
      orderType: table ? "Table" : "Bar",
      note: hash(`why${number}`) < 0.5 ? "Rung up twice" : null,
      totalIncTax: incTax,
      totalExTax: round2(incTax / 1.1),
      totalTax: round2(incTax - incTax / 1.1),
      totalCost: hash(`cost${number}`) < 0.3 ? null : round2(incTax * 0.3),
      openedRegisterName: REGISTERS[Math.floor(hash(`r${number}`) * REGISTERS.length)],
      deletedRegisterName: REGISTERS[Math.floor(hash(`dr${number}`) * REGISTERS.length)],
      staffName: STAFF[Math.floor(hash(`s${number}`) * STAFF.length)],
      deletedByStaffName: STAFF[Math.floor(hash(`x${number}`) * STAFF.length)],
      tableNumber: table ? String(1 + Math.floor(hash(`tn${number}`) * 40)) : null,
      customerName: null,
    };
  });
}

export function demoDeletedSaleTotals(from: string, to: string, today = venueToday()): DeletedSaleDay[] {
  return datesOf(from, to).flatMap(date => {
    const rows = deletedOn(date, today);
    if (!rows.length) return [];
    const total = round2(rows.reduce((sum, row) => sum + Number(row.totalIncTax), 0));
    return [{ tradingDate: date, count: rows.length, totalIncTax: total, totalTax: round2(total / 11), hasConflict: false }];
  });
}

function pageOf<T>(page: number, size: number, days: string[], countOn: (date: string) => number, rowsOn: (date: string) => T[]): DataPage<T> {
  const counts = days.map(countOn);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const start = page * size;
  const items: T[] = [];
  let seen = 0;
  for (const [index, date] of days.entries()) {
    if (items.length >= size) break;
    if (seen + counts[index] <= start) {
      seen += counts[index];
      continue;
    }
    const rows = rowsOn(date);
    for (const row of rows) {
      if (seen >= start && items.length < size) items.push(row);
      seen += 1;
    }
  }
  return { items, total, page, size };
}

function newestFirst(filter: RecordFilter, today: string): string[] {
  const to = filter.to < today ? filter.to : addDays(today, -1);
  return datesOf(filter.from, to).reverse();
}

function isDefaultSort(sort: RecordSort | undefined): boolean {
  return !sort || (sort.field === "tradingDate" && sort.direction === "desc");
}

function fieldValue(row: object, field: string): SortValue {
  const value = (row as Record<string, unknown>)[field];
  return typeof value === "number" || (typeof value === "string" && value !== "") ? value : null;
}

export function sortedPage<T extends object>(rows: readonly T[], sort: RecordSort | undefined, page: number, size: number): DataPage<T> {
  const ordered = sort ? sortRows(rows, row => fieldValue(row, sort.field), sort.direction) : [...rows];
  return { items: ordered.slice(page * size, page * size + size), total: ordered.length, page, size };
}

function oneSale(saleNumberValue: string, filter: RecordFilter): { date: string; index: number } | null {
  const sale = parseSaleNumber(saleNumberValue);
  if (!sale || sale.date < filter.from || sale.date > filter.to || sale.index >= salesOn(sale.date, venueToday())) return null;
  return sale;
}

export function demoSaleItems(filter: RecordFilter, page: number, size: number, today = venueToday(), sort?: RecordSort): DataPage<SaleItemRow> {
  const inCategory = (row: SaleItemRow) => !filter.category || row.categoryName === filter.category;
  if (filter.saleNumber) {
    const sale = oneSale(filter.saleNumber, filter);
    const items = sale ? linesOf(sale.date, sale.index).filter(inCategory) : [];
    return { ...sortedPage(items, sort, 0, size), page: 0 };
  }
  const rowsOn = (date: string) => Array.from({ length: salesOn(date, today) }, (_, index) => linesOf(date, salesOn(date, today) - 1 - index)).flat();
  if (filter.category || !isDefaultSort(sort)) {
    return sortedPage(newestFirst(filter, today).flatMap(rowsOn).filter(inCategory), isDefaultSort(sort) ? undefined : sort, page, size);
  }
  const countOn = (date: string) => Array.from({ length: salesOn(date, today) }, (_, index) => lineCount(date, index)).reduce((a, b) => a + b, 0);
  return pageOf(page, size, newestFirst(filter, today), countOn, rowsOn);
}

export function demoPayments(filter: RecordFilter, page: number, size: number, today = venueToday(), sort?: RecordSort): DataPage<PaymentRow> {
  if (filter.saleNumber) {
    const sale = oneSale(filter.saleNumber, filter);
    const items = sale ? [paymentOf(sale.date, sale.index)].filter(row => !filter.paymentType || row.paymentTypeName === filter.paymentType) : [];
    return { items, total: items.length, page: 0, size };
  }
  const all = (date: string) => Array.from({ length: salesOn(date, today) }, (_, index) => paymentOf(date, salesOn(date, today) - 1 - index));
  const rowsOn = filter.paymentType ? (date: string) => all(date).filter(row => row.paymentTypeName === filter.paymentType) : all;
  if (!isDefaultSort(sort)) return sortedPage(newestFirst(filter, today).flatMap(rowsOn), sort, page, size);
  const countOn = filter.paymentType ? (date: string) => rowsOn(date).length : (date: string) => salesOn(date, today);
  return pageOf(page, size, newestFirst(filter, today), countOn, rowsOn);
}

export function createDemoSalesApi(): SalesApi {
  return {
    async getTopSellers(from, to, limit) {
      return demoTopSellers(from, to, limit);
    },
    async getSaleItemMix(from, to) {
      return demoSaleItemMix(from, to);
    },
    async getDeletedSaleTotals(from, to) {
      return demoDeletedSaleTotals(from, to);
    },
    async listSaleItems(filter, page, size, sort) {
      return demoSaleItems(filter, page, size, venueToday(), sort);
    },
    async listPayments(filter, page, size, sort) {
      return demoPayments(filter, page, size, venueToday(), sort);
    },
    async listDeletedSales(filter, page, size, sort) {
      return demoDeletedSales(filter, page, size, venueToday(), sort);
    },
  };
}

export function demoDeletedSales(filter: RecordFilter, page: number, size: number, today = venueToday(), sort?: RecordSort): DataPage<DeletedSaleRow> {
  const days = newestFirst(filter, today);
  const all = days.flatMap(date => deletedOn(date, today)).filter(row => !filter.saleNumber || row.saleNumber === filter.saleNumber);
  return sortedPage(all, isDefaultSort(sort) ? undefined : sort, page, size);
}
