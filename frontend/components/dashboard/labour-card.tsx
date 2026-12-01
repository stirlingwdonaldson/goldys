import Link from "next/link";
import { StatCard } from "@/components/data-display/stat-card";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import type { ApiError, LabourSummary } from "@/lib/api";

export interface DashboardLabourState {
  data?: LabourSummary | null;
  loading: boolean;
  error?: ApiError | null;
  reload: () => void;
}

/** Reuses the authorised wage metric; never invents a labour percentage from unmatched totals. */
export function LabourCard({ state }: { state?: DashboardLabourState }) {
  const { data, loading, error } = state ?? { loading: false };
  const denied = error?.code === "NOT_PERMITTED";
  const card = <StatCard
    label="Recorded wages"
    value={error ? denied ? "Not permitted" : "Unavailable" : loading ? "Loading…" : formatCurrency(data?.labourCost)}
    hint={error ? "Wage figures could not be loaded." : loading ? "Loading Tanda reporting." : data ? `${data.from} to ${data.to}` : "No aggregate wages available."}
    help="Tanda wage observations, excluding super and other oncosts. Missing shifts or team costs can withhold totals; recorded subtotals do not establish complete payroll."
    footer={<>
      {!error && !loading && data?.labourCost == null ? <span className="text-xs text-muted-foreground">No aggregate wages available; inspect recorded team figures.</span> : null}
      {error && !denied ? <Button variant="outline" size="sm" onClick={state?.reload}>Retry wages</Button> : null}
      <Button asChild variant="link" size="sm"><Link href="/staff">View staff &amp; labour</Link></Button>
    </>}
  />;
  return <div><DataQualifications label="Recorded wages" scope={data ? `${data.from} to ${data.to}` : undefined}
    notices={!error && !loading ? data?.notices?.filter(notice => notice.startsWith("labour.cost:")) : []}
    recovery={{ href: "/staff", label: "View staff & labour" }}>{card}</DataQualifications></div>;
}
