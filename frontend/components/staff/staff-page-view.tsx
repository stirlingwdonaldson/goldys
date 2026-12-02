import type { ReactNode } from "react";
import { LabourExplorer } from "./labour-explorer";
import { LabourDaysTable } from "./labour-days-table";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import type { ApiError, LabourSummary } from "@/lib/api";
import { isOwner } from "@/lib/roles";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { StatCard } from "@/components/data-display/stat-card";
import { OwnerOnlyTile } from "@/components/states/owner-only";
import { formatCurrency, formatHours, formatNumber } from "@/lib/format";

interface StaffPageViewProps {
  periodControl?: ReactNode;
  /** Current user's seniority; gates the Owner-only labour-cost surface. */
  seniority?: string;
  /** The selected-period labour summary request. Omitted → the "awaiting data" placeholders. */
  labour?: {
    data: LabourSummary | null;
    loading: boolean;
    error: ApiError | null;
    reload: () => void;
  };
}

/** True when nothing resolved for the period — every figure is null, which is not the same as zero. */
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

/**
 * The Staff & labour page. Roster and hours are visible to every signed-in role;
 * the wage/labour-cost surface is Owner-only per the permission model. Fails
 * closed: an absent seniority locks the labour-cost surface even if the backend
 * returned cost figures.
 */
export function StaffPageView({ seniority, labour, periodControl }: StaffPageViewProps) {
  const canSeeWageTotals = isOwner(seniority) || seniority?.trim().toUpperCase() === "MANAGER";
  const header = <PageHeader title="Staff & labour" description="Review coverage, compare teams, and understand wage costs." actions={periodControl} />;

  if (labour?.loading) return <div className="flex flex-col gap-6">{header}<LoadingState rows={3} /></div>;
  if (labour?.error) {
    return (
      <div className="flex flex-col gap-6">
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

  return (
    <div className="flex flex-col gap-6">
      {header}
      <p className="text-sm text-muted-foreground">Wages only; super and other employment costs excluded pending confirmation. Per-cover figures use booking-size attendance proxies.</p>

      {!s && isOwner(seniority) && (
        <section aria-label="Tanda connection" className="rounded-lg border p-5">
          <h2 className="text-base font-semibold">Tanda reporting</h2>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">No labour figures are available for this period yet. Check the latest sync and any validation issues in Data health.</p>
          <a href="/data-health" className="mt-3 inline-flex text-sm font-medium underline underline-offset-4">Open Tanda connection status</a>
        </section>
      )}

      <LabourCoverage summary={labour?.data} />

      {s ? (
        <Section title="Hours, selected period · all teams">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard label="Scheduled (recorded)" value={formatHours(s.scheduledHours)} />
            <StatCard label="Actual (recorded)" value={formatHours(s.actualHours)} />
            <StatCard label="Roster variance" value={formatHours(s.variance)} />
            <StatCard label="Hours per attendance proxy" value={formatNumber(s.hoursPerCover, 2)} />
          </div>
        </Section>
      ) : (
        <Section title="Rostering & hours">
          <p className="text-sm text-muted-foreground">No roster or worked hours recorded for this period.</p>
        </Section>
      )}


      {!canSeeWageTotals ? (
        <OwnerOnlyTile label="Labour cost" />
      ) : s ? (
        <Section title="Labour cost, selected period · all teams">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard label="Recorded wages" value={formatCurrency(s.labourCost)} />
            <StatCard label="Wages per attendance proxy" value={formatCurrency(s.labourCostPerCover)} />
          </div>
        </Section>
      ) : (
        <Section title="Labour cost">
          <p className="text-sm text-muted-foreground">No wages recorded for this period.</p>
        </Section>
      )}
      {s ? <LabourExplorer key={`${s.from}:${s.to}`} summary={s} showWages={canSeeWageTotals} /> : null}
      <LabourDaysTable summary={s} showWages={canSeeWageTotals} />
    </div>
  );
}

function LabourCoverage({ summary }: { summary?: LabourSummary | null }) {
  if (!summary) return null;
  const notices = [...new Set(summary.notices ?? [])];
  return (
    <section aria-label="Labour data coverage" className="space-y-2 text-sm text-muted-foreground">
      <p className="max-w-prose">Figures reflect available records. Where dates or shifts are unavailable, these are recorded subtotals, not full-period totals. A dash means no figure is available, not zero. Earlier dates may have no records if Tanda was introduced recently.</p>
      {notices.length ? (
        <details>
          <summary className="cursor-pointer underline underline-offset-4">About these figures</summary>
          <ul className="mt-2 list-inside list-disc space-y-1">{notices.map(notice => <li key={notice}>{notice}</li>)}</ul>
        </details>
      ) : null}
    </section>
  );
}
