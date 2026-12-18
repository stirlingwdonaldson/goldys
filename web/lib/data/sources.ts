import type { CompletenessSourceDay, ConnectorFailureEvidence, ConnectorStatus, DataApi, DataCompleteness, ReportingApi, SourceFreshness } from "@/lib/api/types";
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
  OPENTABLE_SIGN_IN_NEEDED: "Its sign-in has expired",
  CONNECTOR_SCHEMA_MISMATCH: "Sent data in a shape Goldy's doesn't read",
  PROCESSING_PARSED_FAILED: "Couldn't read what it sent",
  INVOICE_IDENTITY_WITHHELD: "Held an invoice until its supplier is confirmed",
};

export function failureWords(type: string): string {
  return FAILURE_WORDS[type] ?? type.toLowerCase().replace(/_/g, " ").replace(/^\w/, letter => letter.toUpperCase());
}

export const CLASSIC_DATA_HEALTH = "/classic/data-health";

const possessive = (name: string) => name.endsWith("s") ? `${name}'` : `${name}'s`;

export function signInAction(code: string, name: string, affects: string): string {
  return code === "OPENTABLE"
    ? `Sign in again with Sync OpenTable on Data health in the classic app. ${affects} stay out of date until you do.`
    : `Renew ${possessive(name)} sign-in where it was set up. ${affects} stay out of date until you do.`;
}

const HELD_PREFIX = "Held or needs review: ";

export function heldReason(reason: string): string {
  if (!reason.startsWith(HELD_PREFIX)) return reason;
  const types = reason.slice(HELD_PREFIX.length).replace(/\.$/, "").split(", ").filter(Boolean);
  return types.length ? types.map(failureWords).join("; ") : reason;
}

export type SourceState = "signIn" | "failing" | "gaps" | "held" | "nothing" | "late" | "ok";

export interface HeldDay { date: string; reason: string }

export interface SourceSummary {
  code: string;
  name: string;
  feeds: string;
  affects: string;
  state: SourceState;
  lastDelivered: string | null;
  failingSince: string | null;
  missingDays: string[];
  heldDays: HeldDay[];
  signInNeeded: boolean;
  late: boolean;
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

export function summariseSources(connectors: readonly ConnectorStatus[], days: readonly CompletenessSourceDay[], freshness: readonly SourceFreshness[] = []): SourceSummary[] {
  const codes = [...new Set([connectors, days, freshness].flatMap(rows => rows.map(row => row.source.toUpperCase())))]
    .sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));
  return codes.map(code => {
    const own = connectors.filter(connector => connector.source.toUpperCase() === code);
    const ownDays = days.filter(day => day.source.toUpperCase() === code).sort((a, b) => a.date.localeCompare(b.date));
    const fresh = freshness.find(row => row.source.toUpperCase() === code);
    const missingDays = ownDays.filter(day => UNDELIVERED.has(day.status)).map(day => day.date);
    const heldDays = ownDays.filter(day => day.status === "NEEDS_REVIEW").map(day => ({ date: day.date, reason: heldReason(day.reason) }));
    const failing = own.filter(connector => connector.status === "failed");
    const held = heldDays.length > 0 || own.some(connector => connector.status === "partial");
    const nothing = own.length > 0 && own.every(connector => connector.status === "never_run");
    const signInNeeded = fresh?.signInNeeded === true;
    const late = fresh?.stale === true;
    const state: SourceState = signInNeeded ? "signIn" : failing.length ? "failing" : missingDays.length ? "gaps" : held ? "held"
      : nothing ? "nothing" : late ? "late" : "ok";
    return {
      code,
      ...sourceInfo(code),
      state,
      lastDelivered: fresh?.lastSuccessAt
        ?? latest(own.filter(connector => connector.status !== "failed" && connector.status !== "never_run").map(connector => connector.lastRunAt)),
      failingSince: earliest(failing.map(connector => connector.evidence?.oldestFailureAt ?? connector.failure?.at ?? connector.lastRunAt)),
      missingDays,
      heldDays,
      signInNeeded,
      late,
      connectors: own,
      runnable: own.some(connector => connector.runnable),
    };
  });
}

export function lateUnexplained(source: SourceSummary): boolean {
  return source.late && !source.signInNeeded && !source.connectors.some(connector => connector.status === "failed");
}

const RANK: Record<SourceState, number> = { signIn: 0, failing: 1, gaps: 2, held: 3, late: 4, nothing: 5, ok: 6 };

const forDays = (count: number) => count === 1 ? "for that day are" : "for those days are";

export function sourceIssues(sources: readonly SourceSummary[], formatWhen: (iso: string) => string): SourceIssue[] {
  const issues = sources.flatMap<SourceIssue>(source => {
    const found: SourceIssue[] = [];
    if (source.state === "nothing") {
      return [{ source: source.code, state: "nothing", title: `${source.name} hasn't sent anything yet`, detail: `${source.feeds} show as not received.` }];
    }
    if (source.signInNeeded) {
      found.push({ source: source.code, state: "signIn", title: `${source.name} needs you to sign in again`,
        detail: signInAction(source.code, source.name, source.affects) });
    } else if (source.connectors.some(connector => connector.status === "failed")) {
      found.push({ source: source.code, state: "failing",
        title: source.failingSince ? `${source.name} has failed to deliver since ${formatWhen(source.failingSince)}` : `${source.name} is failing to deliver`,
        detail: `${source.affects} will be partial until it delivers again.` });
    }
    if (source.missingDays.length) {
      found.push({ source: source.code, state: "gaps",
        title: `${source.name} didn't send ${dayList(source.missingDays)}`,
        detail: `${source.affects} ${forDays(source.missingDays.length)} partial.` });
    }
    const held = source.connectors.filter(connector => connector.status === "partial");
    if (source.heldDays.length) {
      const reasons = [...new Set(source.heldDays.map(day => day.reason))].join("; ");
      found.push({ source: source.code, state: "held", title: `${source.name} held ${dayList(source.heldDays.map(day => day.date))} for a check`,
        detail: `${reasons}. ${source.affects} ${forDays(source.heldDays.length)} partial until someone checks.` });
    } else if (held.length) {
      found.push({ source: source.code, state: "held", title: `${source.name} held something back for a check`,
        detail: held.map(connector => connector.failure?.message).find(Boolean) ?? "Part of its last delivery wasn't used until someone checks it." });
    }
    if (lateUnexplained(source)) {
      found.push({ source: source.code, state: "late",
        title: source.lastDelivered ? `${source.name} is late. It last delivered ${formatWhen(source.lastDelivered)}` : `${source.name} is late and has never delivered`,
        detail: `${source.affects} may be missing the latest days.` });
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
  const freshness = completeness.kind === "ok" ? completeness.value.sources : [];
  const sources: Loaded<SourceSummary[]> = connectors.kind === "ok" ? { kind: "ok", value: summariseSources(connectors.value, days, freshness) } : connectors;
  const code = record?.startsWith(SOURCE_RECORD_PREFIX) ? record.slice(SOURCE_RECORD_PREFIX.length) : null;
  const source = code && sources.kind === "ok" ? sources.value.find(candidate => candidate.code === code) : undefined;
  if (!source) return { window, sources, completeness, sheet: null };
  const failures = await load(api.listConnectorFailures(0));
  return {
    window, sources, completeness,
    sheet: { source, failures: failures.kind === "ok" ? { kind: "ok", value: failures.value.items.filter(item => item.source.toUpperCase() === code) } : failures },
  };
}
