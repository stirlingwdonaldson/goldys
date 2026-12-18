import { createLoader, createSerializer, parseAsString, parseAsStringLiteral } from "nuqs/server";
import { urlStateParsers } from "./parsers";

export const FORECAST_TABS = ["model", "backtest", "accuracy", "runs"] as const;

export type ForecastTab = (typeof FORECAST_TABS)[number];

export const FORECAST_RUN_KEY = "forecast";

export const forecastDiagnosticsParsers = {
  tab: parseAsStringLiteral(FORECAST_TABS).withDefault("model"),
  [FORECAST_RUN_KEY]: parseAsString,
};

export const loadForecastDiagnosticsState = createLoader(forecastDiagnosticsParsers);

export const withForecastDiagnosticsState = createSerializer({ ...urlStateParsers, ...forecastDiagnosticsParsers });
