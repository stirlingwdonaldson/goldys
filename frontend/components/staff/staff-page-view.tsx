import type { ReactNode } from "react";
import { LabourExplorer } from "./labour-explorer";
import { LabourDaysTable } from "./labour-days-table";
import { ShiftsTable, type StaffShiftsState } from "./shifts-table";
import { unapprovedTitle } from "./staff-shifts";
import { AttentionCallout } from "@/components/data-display/attention-callout";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import type { ApiError, LabourSummary } from "@/lib/api";
import { isOwner } from "@/lib/roles";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { StatCard, type StatDelta } from "@/components/data-display/stat-card";
import { OwnerOnlyTile } from "@/components/states/owner-only";
import { formatCurrency, formatHours, formatNumber } from "@/lib/format";

interface StaffPageViewProps {
  periodControl?: ReactNode;

  seniority?: string;

  labour?: {
    data: LabourSummary | null;
    loading: boolean;
    error: ApiError | null;
    reload: () => void;
  };

  shifts?: StaffShiftsState;
}

function isEmpty(s: LabourSummary): boolean {
  return [
    s.scheduledHours,
    s.actualHours,
    s.labourCost,
    s.variance,
    s.hoursPerCover,
    s.labourCostPerCover,
    s.fohLabourCostPercent,
    s.bohLabourCostPercent,
  ].every((v) => v == null);
}

export function rosterDelta({ actualHours, scheduledHours }: Pick<LabourSummary, "actualHours" | "scheduledHours">): StatDelta | undefined {
  if (actualHours == null || scheduledHours == null) return undefined;
  const variance = actualHours - scheduledHours;
  if (Math.abs(variance) < 0.05) return { label: "On roster", direction: "flat", tone: "neutral" };
  return { label: `${formatHours(Math.abs(variance))} ${variance > 0 ? "over" : "under"} roster`, direction: variance > 0 ? "up" : "down", tone: "neutral" };
}

const HELP = <>
  <p>Wages are recorded wages from Tanda. Super and other employment costs are not included yet.</p>
  <p>Per-cover figures use booking sizes as a stand-in for guest numbers.</p>
</>;

export function StaffPageView({ seniority, labour, shifts, periodControl }: StaffPageViewProps) {
  const canSeeWageTotals = isOwner(seniority) || seniority?.trim().toUpperCase() === "MANAGER";
  const header = <PageHeader title="Staff and labour" description="What wages and hours cost this period, against the roster." help={HELP} actions={periodControl} />;

  if (labour?.loading) return <div className="flex flex-col gap-8">{header}<LoadingState rows={3} /></div>;
  if (labour?.error) {
    return (
      <div className="flex flex-col gap-8">
        {header}
        {labour.error.code === "NOT_PERMITTED" ? (
          <PermissionDenied subject="labour figures" />
        ) : (
          <ErrorState
            title="Couldn't load labour figures"
            message={labour.error.message}
            onRetry={labour.reload}
          />
        )}
      </div>
    );
  }

  const s = labour?.data && (!isEmpty(labour.data) || labour.data.days?.length) ? labour.data : null;
  const unapproved = s ? unapprovedTitle(s) : null;
  const conflicts = (s?.days ?? []).filter(day => day.hasConflict && day.date >= s!.from && day.date <= s!.to).length;

  return (
    <div className="flex flex-col gap-8">
      {header}

      {!s && isOwner(seniority) ? (
        <AttentionCallout title="Tanda reporting" action={{ href: "/data-health", label: "Open Tanda connection status" }}>
          No labour figures are available for this period yet. Check the latest sync and any validation issues in Data health.
        </AttentionCallout>
      ) : conflicts ? (
        <AttentionCallout title={`${conflicts} team-${conflicts === 1 ? "day has" : "days have"} conflicting sources`} action={{ href: "/reconciliation", label: "Resolve in Reconciliation" }}>
          Hours and wages for those days may change once the conflict is resolved.
        </AttentionCallout>
      ) : null}

      {unapproved ? <AttentionCallout title={unapproved}>They&apos;re counted in wages and hours here and may change.</AttentionCallout> : null}

      {s ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {canSeeWageTotals
            ? <StatCard label="Wages" value={formatCurrency(s.labourCost)} hint="Recorded wages, before super" />
            : <OwnerOnlyTile label="Labour cost" />}
          <StatCard label="Hours worked" value={formatHours(s.actualHours)} delta={rosterDelta(s)} hint={s.hoursPerCover == null ? undefined : `${formatNumber(s.hoursPerCover, 2)} h per cover`} />
          <StatCard label="Hours rostered" value={formatHours(s.scheduledHours)} />
          {canSeeWageTotals
            ? <StatCard label="Wages per cover" value={formatCurrency(s.labourCostPerCover)} help="Covers are estimated from booking sizes." />
            : <StatCard label="Hours per cover" value={formatNumber(s.hoursPerCover, 2)} help="Covers are estimated from booking sizes." />}
        </div>
      ) : (
        <Section title="Rostering & hours">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <p className="text-sm text-muted-foreground">No roster or worked hours recorded for this period.</p>
            {canSeeWageTotals
              ? <p className="text-sm text-muted-foreground">No wages recorded for this period.</p>
              : <OwnerOnlyTile label="Labour cost" />}
          </div>
        </Section>
      )}

      {s ? <LabourExplorer key={`${s.from}:${s.to}`} summary={s} showWages={canSeeWageTotals} /> : null}
      <LabourDaysTable summary={s} showWages={canSeeWageTotals} />
      <ShiftsTable owner={isOwner(seniority)} state={shifts} />
      <LabourFinePrint summary={labour?.data} />
    </div>
  );
}

function LabourFinePrint({ summary }: { summary?: LabourSummary | null }) {
  const notices = [...new Set(summary?.notices ?? [])];
  return (
    <section aria-label="About these figures" className="flex flex-col gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
      <p className="max-w-prose">Wages only; super and other employment costs excluded pending confirmation. Per-cover figures use booking sizes as a stand-in for guests.</p>
      {summary ? <p className="max-w-prose">Figures reflect available records. Where dates or shifts are unavailable, these are recorded subtotals, not full-period totals. A dash means no figure is available, not zero. Earlier dates may have no records if Tanda was introduced recently.</p> : null}
      {notices.length ? (
        <details>
          <summary className="cursor-pointer underline underline-offset-4">About these figures</summary>
          <ul className="mt-2 list-inside list-disc space-y-2">{notices.map(notice => <li key={notice}>{notice}</li>)}</ul>
        </details>
      ) : null}
    </section>
  );
}
