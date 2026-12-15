import type { WidgetSpec } from "@/components/widgets/types";
import type { DashboardFilters, SavedWidget, TrustSummary } from "@/lib/api/types";

export type { WidgetSpec };

export interface TraceEntry {
  tool: string;
  description: string;
  provenance: MetricProvenance[];
}

export interface MetricProvenance {
  metric: string;
  definitionVersion: string;
  range: { from: string; to: string; calendar: "TRADING" | "CALENDAR" };
  grain: "DAY" | "WEEK" | "MONTH" | "TOTAL";
  sourceDomain: string;
  dataFreshness: string | null;
  missingPeriods: string[];
  calculationVersion: string;

  trust: TrustSummary | null;
}

export interface DashboardDraft {
  title: string;
  description: string | null;
  filters: DashboardFilters;
  widgets: SavedWidget[];

  dashboardId?: string | null;
}

export interface AnswerPayload {
  provider?: string | null;
  model?: string | null;
  widgets: WidgetSpec[];
  trace: TraceEntry[];
  asOf: string;
  notices: string[];
  draft?: DashboardDraft | null;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatTurn {
  id: string;
  question: string;
  summary: string;
  answer: AnswerPayload | null;
  error: Error | null;
  working: boolean;
}
