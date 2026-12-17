import type { CompletenessSourceDay, ConnectorFailureEvidence, ConnectorStatus, DataApi, DataCompleteness, ReportingApi } from "@/lib/api/types";
import { dayList, load, type Loaded } from "@/lib/sales/sales";
import { addDays, dayLabel } from "@/lib/url-state/period";

export const SOURCE_WINDOW_DAYS = 28;

interface SourceInfo { name: string; feeds: string; affects: string }

const SOURCES: Record<string, SourceInfo> = {
  LIGHTSPEED: { name: "Lightspeed", feeds: "Sales, payments and register closes", affects: "Net sales and takings" },
  TANDA: { name: "Tanda", feeds: "Wages, hours and the roster", affects: "Wages and Labour %" },
  CTB: { name: "Cooking the Books", feeds: "Invoices, wastage, stocktakes and recipes", affects: "Wastage and invoice purchases" },
  OPENTABLE: { name: "OpenTable", feeds: "Bookings and reviews", affects: "Booked covers and reviews" },
};

const ORDER = ["LIGHTSPEED", "TANDA", "CTB", "OPENTABLE"];

export function sourceInfo(code: string): SourceInfo {
  const known = SOURCES[code.toUpperCase()];
  if (known) return known;
  const name = code.toLowerCase().replace(/[_-]+/g, " ").replace(/^\w/, letter => letter.toUpperCase());
  return { name, feeds: "", affects: `Figures from ${name}` };
}

export function sourceName(code: string): string {
  return sourceInfo(code).name;
}

const FAILURE_WORDS: Record<string, string> = {
  CONNECTOR_FETCH_FAILED: "Couldn't fetch the data",
  CONNECTOR_AUTH_FAILED: "Its sign-in was refused",
  CONNECTOR_SCHEMA_MISMATCH: "Sent data in a shape Goldy's doesn't read",
  PROCESSING_PARSED_FAILED: "Couldn't read what it sent",
  INVOICE_IDENTITY_WITHHELD: "Held an invoice until its supplier is confirmed",
};

export function failureWords(type: string): string {
  return FAILURE_WORDS[type] ?? type.toLowerCase().replace(/_/g, " ").replace(/^\w/, letter => letter.toUpperCase());
}

export type SourceState = "failing" | "gaps" | "held" | "nothing" | "ok";

export interface SourceSummary {
  code: string;
  name: string;
  feeds: string;
  affects: string;
  state: SourceState;
  lastDelivered: string | null;
  failingSince: string | null;
  missingDays: string[];
  connectors: ConnectorStatus[];
  runnable: boolean;
}

export interface SourceIssue {
  source: string;
  state: Exclude<SourceState, "ok">;
  title: string;
  detail: string;
}

const UNDELIVERED = new Set(["MISSING", "FAILED"]);

function latest(values: (string | null | undefined)[]): string | null {
  return values.filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
}

function earliest(values: (string | null | undefined)[]): string | null {
  return values.filter((value): value is string => Boolean(value)).sort()[0] ?? null;
}

export function summariseSources(connectors: readonly ConnectorStatus[], days: readonly CompletenessSourceDay[]): SourceSummary[] {
  const codes = [...new Set([...connectors.map(connector => connector.source.toUpperCase()), ...days.map(day => day.source.toUpperCase())])]
    .sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));
  return codes.map(code => {
    const own = connectors.filter(connector => connector.source.toUpperCase() === code);
    const missingDays = days.filter(day => day.source.toUpperCase() === code && UNDELIVERED.has(day.status)).map(day => day.date).sort();
    const failing = own.filter(connector => connector.status === "failed");
    const held = own.some(connector => connector.status === "partial");
    const nothing = own.length > 0 && own.every(connector => connector.status === "never_run");
    const state: SourceState = failing.length ? "failing" : missingDays.length ? "gaps" : held ? "held" : nothing ? "nothing" : "ok";
    return {
      code,
      ...sourceInfo(code),
      state,
      lastDelivered: latest(own.filter(connector => connector.status !== "failed" && connector.status !== "never_run").map(connector => connector.lastRunAt)),
      failingSince: earliest(failing.map(connector => connector.evidence?.oldestFailureAt ?? connector.failure?.at ?? connector.lastRunAt)),
      missingDays,
      connectors: own,
      runnable: own.some(connector => connector.runnable),
    };
  });
}

const RANK: Record<SourceState, number> = { failing: 0, gaps: 1, held: 2, nothing: 3, ok: 4 };

export function sourceIssues(sources: readonly SourceSummary[], formatWhen: (iso: string) => string): SourceIssue[] {
  const issues = sources.flatMap<SourceIssue>(source => {
    const found: SourceIssue[] = [];
    if (source.state === "nothing") {
      return [{ source: source.code, state: "nothing", title: `${source.name} hasn't sent anything yet`, detail: `${source.feeds} show as not received.` }];
    }
    if (source.connectors.some(connector => connector.status === "failed")) {
      found.push({ source: source.code, state: "failing",
        title: source.failingSince ? `${source.name} has failed to deliver since ${formatWhen(source.failingSince)}` : `${source.name} is failing to deliver`,
        detail: `${source.affects} will be partial until it delivers again.` });
    }
    if (source.missingDays.length) {
      found.push({ source: source.code, state: "gaps",
        title: `${source.name} didn't send ${dayList(source.missingDays)}`,
        detail: `${source.affects} ${source.missingDays.length === 1 ? "for that day are" : "for those days are"} partial.` });
    }
    const held = source.connectors.filter(connector => connector.status === "partial");
    if (held.length) {
      found.push({ source: source.code, state: "held", title: `${source.name} held something back for a check`,
        detail: held.map(connector => connector.failure?.message).find(Boolean) ?? "Part of its last delivery wasn't used until someone checks it." });
    }
    return found;
  });
  return issues.sort((a, b) => RANK[a.state] - RANK[b.state]);
}

const TIME = new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit", timeZone: "Australia/Melbourne" });
const DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" });

export function formatWhen(iso: string, today: string): string {
  const instant = new Date(iso);
  const date = DATE.format(instant);
  const time = TIME.format(instant).replace(" ", "").toLowerCase();
  if (date === today) return `today ${time}`;
  if (date === addDays(today, -1)) return `yesterday ${time}`;
  return `${dayLabel(date)} ${time}`;
}

export const SOURCE_RECORD_PREFIX = "source:";

export interface SourceSheetModel {
  source: SourceSummary;
  failures: Loaded<ConnectorFailureEvidence[]>;
}

export interface SourcesModel {
  window: { from: string; to: string };
  sources: Loaded<SourceSummary[]>;
  completeness: Loaded<DataCompleteness>;
  sheet: SourceSheetModel | null;
}

export async function loadSources(api: DataApi & Pick<ReportingApi, "getDataCompleteness">, today: string, record: string | null): Promise<SourcesModel> {
  const window = { from: addDays(today, -SOURCE_WINDOW_DAYS), to: addDays(today, -1) };
  const [connectors, completeness] = await Promise.all([
    load(api.listConnectorStatuses()),
    load(api.getDataCompleteness(window.from, window.to)),
  ]);
  const days = completeness.kind === "ok" ? completeness.value.days : [];
  const sources: Loaded<SourceSummary[]> = connectors.kind === "ok" ? { kind: "ok", value: summariseSources(connectors.value, days) } : connectors;
  const code = record?.startsWith(SOURCE_RECORD_PREFIX) ? record.slice(SOURCE_RECORD_PREFIX.length) : null;
  const source = code && sources.kind === "ok" ? sources.value.find(candidate => candidate.code === code) : undefined;
  if (!source) return { window, sources, completeness, sheet: null };
  const failures = await load(api.listConnectorFailures(0));
  return {
    window, sources, completeness,
    sheet: { source, failures: failures.kind === "ok" ? { kind: "ok", value: failures.value.items.filter(item => item.source.toUpperCase() === code) } : failures },
  };
}
