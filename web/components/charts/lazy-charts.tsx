"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

function ChartLoading() {
  return <Skeleton aria-busy className="size-full" />;
}

export const ForecastChart = dynamic(() => import("./forecast-chart").then(module => module.ForecastChart), { ssr: false, loading: ChartLoading });
export const MultiLineChart = dynamic(() => import("./multi-line-chart").then(module => module.MultiLineChart), { ssr: false, loading: ChartLoading });
export const RadarAmountChart = dynamic(() => import("./radar-amount-chart").then(module => module.RadarAmountChart), { ssr: false, loading: ChartLoading });
export const StackedBarsChart = dynamic(() => import("./stacked-bars-chart").then(module => module.StackedBarsChart), { ssr: false, loading: ChartLoading });
export const TrendChart = dynamic(() => import("./trend-chart").then(module => module.TrendChart), { ssr: false, loading: ChartLoading });
export const VarianceBridgeChart = dynamic(() => import("./variance-bridge-chart").then(module => module.VarianceBridgeChart), { ssr: false, loading: ChartLoading });
