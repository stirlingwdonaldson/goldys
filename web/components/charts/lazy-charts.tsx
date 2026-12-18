"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

function ChartLoading() {
  return <Skeleton aria-busy className="size-full" />;
}

export const BarsChart = dynamic(() => import("./bars-chart").then(module => module.BarsChart), { ssr: false, loading: ChartLoading });
export const ForecastChart = dynamic(() => import("./forecast-chart").then(module => module.ForecastChart), { ssr: false, loading: ChartLoading });
export const MultiLineChart = dynamic(() => import("./multi-line-chart").then(module => module.MultiLineChart), { ssr: false, loading: ChartLoading });
export const RadarAmountChart = dynamic(() => import("./radar-amount-chart").then(module => module.RadarAmountChart), { ssr: false, loading: ChartLoading });
export const RadialBarsChart = dynamic(() => import("./polar-charts").then(module => module.RadialBarsChart), { ssr: false, loading: ChartLoading });
export const SeriesAreaChart = dynamic(() => import("./area-chart").then(module => module.SeriesAreaChart), { ssr: false, loading: ChartLoading });
export const SeriesRadarChart = dynamic(() => import("./polar-charts").then(module => module.SeriesRadarChart), { ssr: false, loading: ChartLoading });
export const ShareChart = dynamic(() => import("./polar-charts").then(module => module.ShareChart), { ssr: false, loading: ChartLoading });
export const StackedBarsChart = dynamic(() => import("./stacked-bars-chart").then(module => module.StackedBarsChart), { ssr: false, loading: ChartLoading });
export const TrendChart = dynamic(() => import("./trend-chart").then(module => module.TrendChart), { ssr: false, loading: ChartLoading });
export const VarianceBridgeChart = dynamic(() => import("./variance-bridge-chart").then(module => module.VarianceBridgeChart), { ssr: false, loading: ChartLoading });
