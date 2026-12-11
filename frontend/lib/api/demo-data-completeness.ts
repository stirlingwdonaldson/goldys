import type {
  CompletenessIssue,
  CompletenessSourceDay,
  DataCompleteness,
  SalesAgreementDay,
  SourceFreshness,
} from "./types";

const DAY_MS = 86_400_000;
const TANDA_COVERAGE_START = "2026-11-23";

function isoDay(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDay(new Date(y, m - 1, d + days));
}

function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let day = from; day <= to && out.length < 92; day = addDays(day, 1)) out.push(day);
  return out;
}

function issue(type: string, failureClass: CompletenessIssue["failureClass"], connectorName: string, day: string): CompletenessIssue {
  return { type, failureClass, connectorName, runs: 1, latestRunId: `demo-${connectorName}-${day}` };
}

function sourceDay(
  source: string,
  date: string,
  today: string,
  published: CompletenessSourceDay["published"],
  extra: Partial<CompletenessSourceDay> = {},
): CompletenessSourceDay {
  const held = extra.held ?? [];
  const failed = extra.failed ?? [];
  const missing = published.filter((p) => p.missing).map((p) => p.dataset);
  const total = published.reduce((sum, p) => sum + p.records, 0);
  const anyExpected = published.some((p) => p.expected);
  const [status, reason]: [CompletenessSourceDay["status"], string] =
    failed.length > 0 ? ["FAILED", `Open failure: ${failed.map((f) => f.type).join(", ")}.`]
      : extra.reason && missing.length > 0 ? ["MISSING", extra.reason]
        : missing.length > 0 ? ["MISSING", `Nothing published for ${missing.join(", ")}.`]
          : held.length > 0 ? ["NEEDS_REVIEW", `Held or needs review: ${held.map((h) => h.type).join(", ")}.`]
            : date >= today ? ["IN_PROGRESS", "Trading day not finished."]
              : total > 0 ? ["COMPLETE", "Published."]
                : anyExpected ? ["EMPTY", "Captured; the source reported no records."]
                  : ["NOT_EXPECTED", "Before this source's coverage starts."];
  return {
    source,
    date,
    status,
    reason,
    runs: extra.runs ?? 1,
    landed: extra.landed ?? (total > 0 ? 1 : 0),
    published,
    held,
    failed,
    recoveredFailures: extra.recoveredFailures ?? 0,
  };
}

export function demoDataCompleteness(range: { from?: string; to?: string }, now: Date = new Date()): DataCompleteness {
  const today = isoDay(now);
  const to = range.to && range.to <= today ? range.to : today;
  const from = range.from && range.from <= to ? range.from : addDays(to, -13);
  const dates = daysBetween(from, to);
  const capturedThrough = addDays(today, -4);
  const days: CompletenessSourceDay[] = [];

  dates.forEach((date, index) => {
    const past = date < today;
    const lightspeedMissing = past && index === 2;
    days.push(sourceDay("LIGHTSPEED", date, today, [
      { dataset: "daily-sales", records: lightspeedMissing || !past ? 0 : 1, expected: past, missing: lightspeedMissing },
      { dataset: "payments", records: lightspeedMissing || !past ? 0 : 640 + index * 7, expected: past, missing: lightspeedMissing },
      { dataset: "sale-items", records: lightspeedMissing || !past ? 0 : 1_180 + index * 11, expected: past, missing: lightspeedMissing },
    ], {
      runs: lightspeedMissing ? 0 : 4,
      landed: lightspeedMissing ? 0 : 4,
      held: past && index % 5 === 1 ? [issue("PAYMENT_REVISION_HELD", "NEEDS_REVIEW", "lightspeed-payments", date)] : [],
      recoveredFailures: index === 4 ? 1 : 0,
    }));

    const ctbFailed = past && index === 6;
    days.push(sourceDay("CTB", date, today, [
      { dataset: "daily-sales", records: ctbFailed || !past ? 0 : 1, expected: past, missing: ctbFailed },
      { dataset: "product-sales", records: ctbFailed || !past ? 0 : 210 + index, expected: false, missing: false },
      { dataset: "invoices", records: index % 3 === 0 ? 2 : 0, expected: false, missing: false },
    ], {
      runs: 3,
      landed: ctbFailed ? 1 : 12,
      failed: ctbFailed ? [issue("CONNECTOR_SCHEMA_MISMATCH", "RECOVERABLE", "ctb-revenue", date)] : [],
      held: past && index % 4 === 3 ? [issue("INVENTORY_PARENT_CAPTURE_HELD", "NEEDS_REVIEW", "ctb-revenue", date)] : [],
    }));

    const tandaExpected = past && date >= TANDA_COVERAGE_START;
    const tandaGap = tandaExpected && date > addDays(today, -3);
    days.push(sourceDay("TANDA", date, today, [
      { dataset: "labour", records: tandaExpected && !tandaGap ? 28 + (index % 4) : 0, expected: tandaExpected, missing: tandaGap },
    ], { runs: tandaGap ? 0 : 24, landed: tandaGap ? 0 : 24 }));

    const otMissing = past && date > capturedThrough;
    days.push(sourceDay("OPENTABLE", date, today, [
      { dataset: "reservations", records: index % 7 === 0 ? 0 : 30 + index, expected: past, missing: otMissing },
    ], {
      runs: date === capturedThrough ? 1 : 0,
      landed: date === capturedThrough ? 24 : 0,
      reason: `Not captured since ${capturedThrough}.`,
    }));
  });

  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();
  const sources: SourceFreshness[] = [
    { source: "LIGHTSPEED", lastRunAt: hoursAgo(5), lastSuccessAt: hoursAgo(5), expectedEveryMinutes: 1440, stale: false, signInNeeded: false, capturedThrough: isoDay(new Date(now.getTime() - 5 * 3_600_000)) },
    { source: "CTB", lastRunAt: hoursAgo(7), lastSuccessAt: hoursAgo(31), expectedEveryMinutes: 1440, stale: false, signInNeeded: false, capturedThrough: isoDay(new Date(now.getTime() - 31 * 3_600_000)) },
    { source: "TANDA", lastRunAt: hoursAgo(50), lastSuccessAt: hoursAgo(50), expectedEveryMinutes: 60, stale: true, signInNeeded: false, capturedThrough: isoDay(new Date(now.getTime() - 50 * 3_600_000)) },
    { source: "OPENTABLE", lastRunAt: hoursAgo(20), lastSuccessAt: new Date(now.getTime() - 4 * DAY_MS).toISOString(), expectedEveryMinutes: 1440, stale: true, signInNeeded: true, capturedThrough },
  ];

  const salesAgreement: SalesAgreementDay[] = dates.flatMap((date, index): SalesAgreementDay[] => {
    if (date >= today || index === 2) return [];
    const lightspeed = 14_000 + index * 913.4;
    if (index === 6) return [{ date, lightspeed, lightspeedBasis: "LIGHTSPEED", ctb: null, difference: null, tolerance: Math.max(50, lightspeed * 0.01), conflict: false }];
    const ctb = index % 4 === 1 ? lightspeed - 1_640.25 : lightspeed - 18.4;
    const difference = lightspeed - ctb;
    const tolerance = Math.max(50, Math.abs(lightspeed) * 0.01);
    return [{ date, lightspeed, lightspeedBasis: "LIGHTSPEED", ctb, difference, tolerance, conflict: Math.abs(difference) > tolerance }];
  });

  return { from, to, timezone: "Australia/Melbourne", generatedAt: now.toISOString(), sources, days, salesAgreement };
}
