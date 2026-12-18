import type { ConflictSheetView } from "@/components/data/conflict-sheet";
import type { SourceSheetView } from "@/components/data/source-sheet";
import { formatValue } from "@/lib/format";
import { dayLabel } from "@/lib/url-state/period";
import { figureOf, type ConflictSheetModel } from "./conflicts";
import { CLASSIC_DATA_HEALTH, failureWords, lateUnexplained, signInAction, type SourceSheetModel } from "./sources";

export function sourceSheetView(model: SourceSheetModel, when: (iso: string) => string, returnTo: string): SourceSheetView {
  const { source } = model;
  return {
    name: source.name,
    state: source.state,
    feeds: source.feeds,
    affects: source.affects,
    delivered: source.lastDelivered ? when(source.lastDelivered) : null,
    missingDays: source.missingDays.map(dayLabel),
    heldDays: source.heldDays.map(day => ({ day: dayLabel(day.date), reason: day.reason })),
    problems: [
      ...source.signInNeeded ? [{
        id: "sign-in", what: "Needs you to sign in again", message: signInAction(source.code, source.name, source.affects), when: null,
        link: source.code === "OPENTABLE" ? { href: CLASSIC_DATA_HEALTH, label: "Open Data health in the classic app" } : null,
      }] : [],
      ...lateUnexplained(source) ? [{
        id: "late", what: "Late", link: null,
        message: source.lastDelivered ? `Hasn't delivered on schedule. It last delivered ${when(source.lastDelivered)}.` : "Hasn't delivered on schedule and has never delivered.",
        when: null,
      }] : [],
      ...source.connectors.filter(connector => connector.failure && (connector.status === "failed" || connector.status === "partial")).map(connector => ({
        id: connector.connectorName,
        what: failureWords(connector.failure!.type),
        message: connector.failure!.message,
        when: connector.failure!.at ? `Last tried ${when(connector.failure!.at)}` : null,
        link: null,
      })),
    ],
    failures: model.failures.kind === "ok"
      ? { kind: "ok", value: model.failures.value.map(failure => ({ id: failure.runId, when: when(failure.failureAt), what: failureWords(failure.failureType), affected: failure.failureScopeCount })) }
      : model.failures,
    technical: source.connectors.map(connector => ({
      id: connector.connectorName,
      connector: connector.connectorName,
      status: connector.status,
      lastRun: connector.lastRunAt ? when(connector.lastRunAt) : null,
      runId: connector.evidence?.runId ?? null,
      error: connector.failure?.stackTrace ?? connector.failure?.message ?? null,
    })),
    run: source.runnable ? { action: "/data/sources/run", returnTo, source: source.code } : null,
  };
}

export function conflictSheetView(sheet: ConflictSheetModel, when: (iso: string) => string, returnTo: string): ConflictSheetView {
  const title = sheet.kind === "daily" ? `Sales, ${dayLabel(sheet.date)}` : `${capitalise(sheet.product ?? "")}, ${dayLabel(sheet.date)}`;
  const form = { action: "/data/conflicts/decide", returnTo, date: sheet.date, product: sheet.product, field: "daily_sales" };
  if (sheet.record.kind !== "ok") return { title, description: "", kind: sheet.kind, status: sheet.record, figures: [], decided: null, form };
  const field = sheet.record.value.fields[0];
  const figures = (field?.sources ?? []).map(figureOf);
  const decidedSource = field?.overridden ? field.authoritativeSource : null;
  const priced = figures.filter(figure => figure.amount !== null).sort((a, b) => b.amount! - a.amount!);
  const gap = priced.length === figures.length && priced.length > 1 ? priced[0].amount! - priced.at(-1)!.amount! : null;
  const missing = figures.filter(figure => !figure.present).map(figure => figure.name);
  return {
    title,
    kind: sheet.kind,
    status: { kind: "ok" },
    description: missing.length ? `${missing.join(" and ")} has no figure for this.`
      : gap !== null ? `${priced.at(-1)!.name} is ${formatValue(gap, "currency", { cents: true })} lower than ${priced[0].name}.` : "The sources disagree on this figure.",
    figures,
    decided: decidedSource ? {
      name: figures.find(figure => figure.source === decidedSource)?.name ?? decidedSource,
      by: field.overrideActor ?? null,
      when: field.overrideAt ? when(field.overrideAt) : null,
      reason: field.overrideReason ?? null,
    } : null,
    form: { ...form, field: field?.name ?? form.field },
  };
}


function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
