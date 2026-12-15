"use client";

import { EmptyState } from "@/components/states/empty-state";
import { useDashboardData } from "@/components/dashboard/editorial/use-dashboard-data";
import { EditorialDashboard } from "@/components/dashboard/editorial/editorial-dashboard";

// PROTOTYPE: the editorial, warm (B) dashboard chosen from the style variants (see
// docs/design/ideation-loop.md). The production Home is ProductionDashboard in
// components/dashboard/production-dashboard.tsx.
export default function DashboardPage() {
  const data = useDashboardData();
  if (data.loading) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;
  if (!data.d) return <EmptyState title="No dashboard data" description="Metrics will appear once connectors run." />;
  return <EditorialDashboard data={data} />;
}
