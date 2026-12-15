"use client";

import { EmptyState } from "@/components/states/empty-state";
import { LoadingState } from "@/components/states/loading-state";
import { useDashboardData } from "@/components/dashboard/editorial/use-dashboard-data";
import { EditorialDashboard } from "@/components/dashboard/editorial/editorial-dashboard";

// Home: the editorial warm dashboard, ordered by the owner's jobs (docs/design/information-architecture.md).
export default function DashboardPage() {
  const data = useDashboardData();
  if (data.loading) return <LoadingState rows={8} />;
  if (!data.d) return <EmptyState title="No dashboard data" description="Metrics will appear once connectors run." />;
  return <EditorialDashboard data={data} />;
}
