import type { TrendPoint } from "@/components/charts/trend-chart";
import type { DailyBar } from "@/components/charts/daily-bars-chart";
import type { MetricTileProps } from "@/components/metrics/metric-tile";
import type { RestOfWeekDay } from "@/components/briefing/rest-of-week";
import type { MatrixRow } from "@/components/tables/matrix";
import type { StockCoverForecast } from "@/lib/api/types";

export const SAMPLE_HEADLINES: Omit<MetricTileProps, "size">[] = [
  {
    label: "Net sales",
    unit: "currency",
    polarity: "higherIsBetter",
    figure: { kind: "value", value: 32_640 },
    comparisons: [{ kind: "target", value: 31_500 }, { kind: "lastYear", value: 30_120 }, { kind: "forecast", value: 32_100 }],
    href: "/sales",
  },
  {
    label: "Labour %",
    unit: "percent",
    polarity: "lowerIsBetter",
    figure: { kind: "value", value: 31.4, note: { kind: "partial", text: "Wages: Tuesday missing" } },
    comparisons: [{ kind: "target", value: 30 }, { kind: "lastYear", value: 32.1 }],
    qualification: "Not yet validated",
    href: "/labour",
  },
  {
    label: "Prime cost %",
    unit: "percent",
    polarity: "lowerIsBetter",
    figure: { kind: "notYetAvailable", needs: "Needs stock valuation from Cooking the Books" },
  },
];

export const SAMPLE_SECONDARY: Omit<MetricTileProps, "size">[] = [
  {
    label: "GP %",
    unit: "percent",
    polarity: "higherIsBetter",
    figure: { kind: "value", value: 68.2 },
    comparisons: [{ kind: "target", value: 70 }, { kind: "lastYear", value: 67.5 }],
  },
  {
    label: "Covers",
    unit: "count",
    polarity: "higherIsBetter",
    figure: { kind: "value", value: 1284 },
    comparisons: [{ kind: "target", value: null }, { kind: "lastYear", value: 1190 }, { kind: "forecast", value: 1260 }],
  },
];

export const SAMPLE_TREND: TrendPoint[] = [
  ["13 Oct", 96_400, 98_000, 92_100],
  ["20 Oct", 99_800, 98_000, 95_600],
  ["27 Oct", 101_200, 100_000, 97_300],
  ["3 Nov", 97_600, 100_000, 96_900],
  ["10 Nov", 103_900, 101_000, 99_200],
  ["17 Nov", 104_700, 102_000, 98_800],
  ["24 Nov", 108_300, 103_000, 101_500],
  ["1 Dec", 106_100, 104_000, 103_900],
  ["8 Dec", 109_800, 105_000, 104_200],
].map(([label, actual, target, lastYear]) => ({ label: String(label), actual: Number(actual), target: Number(target), lastYear: Number(lastYear) }));

export const SAMPLE_FORECAST_TREND: TrendPoint[] = [
  ...SAMPLE_TREND.slice(-5, -1),
  { ...SAMPLE_TREND[SAMPLE_TREND.length - 1], forecast: SAMPLE_TREND[SAMPLE_TREND.length - 1].actual },
  { label: "15 Dec", actual: null, target: 105_000, lastYear: 106_900, forecast: 107_400 },
  { label: "22 Dec", actual: null, target: 118_000, lastYear: 121_300, forecast: 120_200 },
];

export const SAMPLE_DAILY: DailyBar[] = [
  { label: "Mon", actual: 9_120, target: 9_400 },
  { label: "Tue", actual: 10_480, target: 10_100 },
  { label: "Wed", actual: 12_940, target: 12_000 },
  { label: "Thu", actual: null, target: 13_600 },
  { label: "Fri", actual: 21_750, target: 20_400 },
  { label: "Sat", actual: 24_310, target: 23_900 },
  { label: "Sun", actual: 17_020, target: 17_600 },
];

export const SAMPLE_BRIDGE = {
  start: { label: "Target", value: 31_500 },
  steps: [
    { label: "Covers", value: 1_800 },
    { label: "Spend per head", value: -900 },
    { label: "Food vs bev", value: 240 },
  ],
  end: { label: "Actual" },
};

export const SAMPLE_LABOUR_BY_DAY = [
  { label: "Mon", boh: 1_860, foh: 1_420 },
  { label: "Tue", boh: 1_910, foh: 1_510 },
  { label: "Wed", boh: 2_140, foh: 1_780 },
  { label: "Thu", boh: 2_260, foh: 1_990 },
  { label: "Fri", boh: 3_120, foh: 2_940 },
  { label: "Sat", boh: 3_380, foh: 3_210 },
  { label: "Sun", boh: 2_610, foh: 2_330 },
];

export const SAMPLE_MATRIX_COLUMNS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const SAMPLE_MATRIX: MatrixRow[] = [
  { label: "Food", values: [4_980, 5_620, 6_910, 7_240, 11_380, 12_860, 9_410] },
  { label: "Beer", values: [2_310, 2_740, 3_360, null, 6_120, 6_980, 4_150] },
  { label: "Wine", values: [910, 1_120, 1_470, 1_610, 2_480, 2_710, 1_960] },
  { label: "Spirits", values: [540, 610, 760, 890, 1_420, 1_390, 980] },
  { label: "Non-alc", values: [380, 390, 440, 470, 350, 370, 520] },
];

export interface SampleShift {
  id: string;
  name: string;
  department: "BOH" | "FOH";
  day: string;
  hours: number;
  cost: number | null;
  rostered: number;
}

export const SAMPLE_SHIFTS: SampleShift[] = [
  { id: "s-101", name: "Priya Nair", department: "FOH", day: "Fri 11 Dec", hours: 9.5, cost: 342, rostered: 8 },
  { id: "s-102", name: "Tom Walsh", department: "BOH", day: "Fri 11 Dec", hours: 10, cost: 395, rostered: 10 },
  { id: "s-103", name: "Mia Chen", department: "FOH", day: "Sat 12 Dec", hours: 7.5, cost: 301, rostered: 7.5 },
  { id: "s-104", name: "Jack O'Brien", department: "BOH", day: "Sat 12 Dec", hours: 11.25, cost: null, rostered: 9 },
  { id: "s-105", name: "Ava Rossi", department: "FOH", day: "Sun 13 Dec", hours: 6, cost: 228, rostered: 6 },
  { id: "s-106", name: "Liam Kelly", department: "BOH", day: "Sun 13 Dec", hours: 8, cost: 296, rostered: 8.5 },
];

export const SAMPLE_REST_OF_WEEK: RestOfWeekDay[] = [
  { day: "Thu 17", bookings: 64, bookingsLastYear: 58, rosteredHours: 96, budgetHours: 92 },
  { day: "Fri 18", bookings: 142, bookingsLastYear: 151, rosteredHours: 138, budgetHours: 140 },
  { day: "Sat 19", bookings: 188, bookingsLastYear: 176, rosteredHours: 152, budgetHours: 152 },
  { day: "Sun 20", bookings: null, bookingsLastYear: 121, rosteredHours: 118, budgetHours: 110 },
];

export const SAMPLE_SPARKS: Record<string, (number | null)[]> = {
  sales: [96.4, 99.8, 101.2, 97.6, 103.9, 104.7, 108.3, 106.1, 109.8],
  labour: [30.1, 29.8, 31.2, 30.6, 29.4, 30.2, 31.9, null, 31.4],
  covers: [1110, 1150, 1206, 1180, 1242, 1238, 1301, 1266, 1284],
};

export const SAMPLE_STOCK_COVER: StockCoverForecast = {
  asOf: "2026-12-16",
  horizonDays: 7,
  modelVersion: "sample",
  stocktakeId: 1,
  stocktakeDate: "2026-12-11",
  notices: [],
  items: [
    { rank: 1, stockCode: "KEG-PALE", description: "Pale ale keg", supplierName: "Brewery", onHandTodayPacks: 2, firstShortfallDate: "2026-12-18", status: "SHORTFALL" },
    { rank: 2, stockCode: "CHIPS-12", description: "Shoestring chips", supplierName: "Wholesaler", onHandTodayPacks: 3, firstShortfallDate: "2026-12-19", status: "SHORTFALL_OPEN_ORDER" },
    { rank: 3, stockCode: "PARMA-CHK", description: "Chicken breast", supplierName: "Butcher", onHandTodayPacks: 11, firstShortfallDate: null, status: "OK" },
    { rank: 4, stockCode: "LIME-KG", description: "Limes", supplierName: "Grocer", onHandTodayPacks: null, firstShortfallDate: null, status: "NO_COUNT" },
  ],
};
