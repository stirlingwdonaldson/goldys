import { createLoader, createParser, createSerializer, parseAsArrayOf, parseAsFloat, parseAsInteger, parseAsString, parseAsStringLiteral } from "nuqs/server";
import { parsePeriod, serializePeriod, samePeriod } from "./period";

export const SCOPES = ["food", "bev", "both"] as const;
export type Scope = (typeof SCOPES)[number];

export const parseAsPeriod = createParser({
  parse: parsePeriod,
  serialize: serializePeriod,
  eq: samePeriod,
});

export const parseAsScope = parseAsStringLiteral(SCOPES).withDefault("both");

export const urlStateParsers = {
  period: parseAsPeriod,
  scope: parseAsScope,
};

export const loadUrlState = createLoader(urlStateParsers);

export const withUrlState = createSerializer(urlStateParsers);

export const parseAsAskFrom = parseAsString;

export const RECORD_KEY = "record";

export const parseAsRecord = parseAsString;

export const NEEDS_YOU_KEY = "needs";

export const parseAsNeedsYou = parseAsStringLiteral(["all"] as const);

export const TARGETS_RESULT_KEY = "targets";

export const TARGETS_RESULTS = ["saved", "filled", "filledSome", "invalid", "denied", "failed"] as const;

export type TargetsResult = (typeof TARGETS_RESULTS)[number];

export const parseAsTargetsResult = parseAsStringLiteral(TARGETS_RESULTS);

export const loadTargetsResult = createLoader({ [TARGETS_RESULT_KEY]: parseAsTargetsResult });

export const FORECAST_RESULT_KEY = "forecast";

export const FORECAST_RESULTS = ["started", "denied", "failed"] as const;

export type ForecastResult = (typeof FORECAST_RESULTS)[number];

export const loadForecastResult = createLoader({ [FORECAST_RESULT_KEY]: parseAsStringLiteral(FORECAST_RESULTS) });

export const FORECAST_VIEWS = ["weeks", "days"] as const;

export type ForecastViewMode = (typeof FORECAST_VIEWS)[number];

export const forecastViewParsers = { view: parseAsStringLiteral(FORECAST_VIEWS).withDefault("weeks") };

export const loadForecastViewMode = createLoader(forecastViewParsers);

export const withForecastView = createSerializer({ ...urlStateParsers, ...forecastViewParsers });

export const scenarioParsers = {
  foodPrice: parseAsFloat.withDefault(0),
  bevPrice: parseAsFloat.withDefault(0),
  dropOff: parseAsFloat.withDefault(0),
  traffic: parseAsFloat.withDefault(0),
  trafficDays: parseAsArrayOf(parseAsInteger).withDefault([]),
  sessionDay: parseAsInteger,
  sessionCovers: parseAsInteger.withDefault(0),
  sessionSpend: parseAsFloat.withDefault(0),
};

export const SCENARIO_URL_KEYS = {
  foodPrice: "food", bevPrice: "bev", dropOff: "drop", traffic: "traffic",
  trafficDays: "on", sessionDay: "session", sessionCovers: "covers", sessionSpend: "spend",
} as const;

export const SORT_DIRECTIONS = ["asc", "desc"] as const;

export const tableSortParsers = {
  sort: parseAsString,
  dir: parseAsStringLiteral(SORT_DIRECTIONS),
};

export const SALES_TABS = ["rows", "items", "deleted"] as const;

export type SalesTab = (typeof SALES_TABS)[number];

export const salesRecordParsers = {
  tab: parseAsStringLiteral(SALES_TABS).withDefault("rows"),
  page: parseAsInteger.withDefault(1),
  q: parseAsString,
  category: parseAsString,
  ...tableSortParsers,
  sellers: parseAsString,
  mix: parseAsString,
  [RECORD_KEY]: parseAsRecord,
};

export const loadSalesRecords = createLoader(salesRecordParsers);

export const withSalesState = createSerializer({ ...urlStateParsers, ...salesRecordParsers });

export const LABOUR_TABS = ["days", "teams", "shifts", "ahead"] as const;

export type LabourTab = (typeof LABOUR_TABS)[number];

export const SHIFT_FILTERS = ["pending", "approved", "leave"] as const;

export type ShiftFilter = (typeof SHIFT_FILTERS)[number];

export const parseAsShiftFilter = parseAsStringLiteral(SHIFT_FILTERS);

export const labourRecordParsers = {
  tab: parseAsStringLiteral(LABOUR_TABS).withDefault("days"),
  trend: parseAsString,
  split: parseAsString,
  show: parseAsShiftFilter,
  [RECORD_KEY]: parseAsRecord,
};

export const loadLabourRecords = createLoader(labourRecordParsers);

export const withLabourState = createSerializer({ ...urlStateParsers, ...labourRecordParsers });

export const STOCK_TABS = ["rows", "cogs", "wastage", "invoices", "stocktakes", "cover", "recipes"] as const;

export type StockTab = (typeof STOCK_TABS)[number];

export const STOCKTAKE_CHANGE_FILTERS = ["changes", "changed", "new", "gone", "unit", "all"] as const;

export type StocktakeChangeFilter = (typeof STOCKTAKE_CHANGE_FILTERS)[number];

export const stockSheetParsers = {
  vs: parseAsInteger,
  chg: parseAsStringLiteral(STOCKTAKE_CHANGE_FILTERS).withDefault("changes"),
  sq: parseAsString,
};

export const stockRecordParsers = {
  tab: parseAsStringLiteral(STOCK_TABS).withDefault("rows"),
  page: parseAsInteger.withDefault(1),
  q: parseAsString,
  waste: parseAsString,
  [RECORD_KEY]: parseAsRecord,
  ...stockSheetParsers,
};

export const loadStockRecords = createLoader(stockRecordParsers);

export const withStockState = createSerializer({ ...urlStateParsers, ...stockRecordParsers });

export const CASH_TABS = ["days", "closes", "payments"] as const;

export type CashTab = (typeof CASH_TABS)[number];

export const cashRecordParsers = {
  tab: parseAsStringLiteral(CASH_TABS).withDefault("days"),
  page: parseAsInteger.withDefault(1),
  ptype: parseAsString,
  q: parseAsString,
  ...tableSortParsers,
};

export const loadCashRecords = createLoader(cashRecordParsers);

export const withCashState = createSerializer({ ...urlStateParsers, ...cashRecordParsers });

export const GUESTS_TABS = ["days", "reviews"] as const;

export type GuestsTab = (typeof GUESTS_TABS)[number];

export const REVIEW_SENTIMENTS = ["positive", "neutral", "negative"] as const;

export type ReviewSentimentFilter = (typeof REVIEW_SENTIMENTS)[number];

export const guestsRecordParsers = {
  tab: parseAsStringLiteral(GUESTS_TABS).withDefault("days"),
  sentiment: parseAsStringLiteral(REVIEW_SENTIMENTS),
  [RECORD_KEY]: parseAsRecord,
};

export const loadGuestsRecords = createLoader(guestsRecordParsers);

export const withGuestsState = createSerializer({ ...urlStateParsers, ...guestsRecordParsers });

export const ASK_THREAD_KEY = "thread";

export const loadAskThread = createLoader({ [ASK_THREAD_KEY]: parseAsString, from: parseAsAskFrom });
