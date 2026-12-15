"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useApi } from "@/lib/demo-mode";
import { useQuery } from "@tanstack/react-query";
import { useCurrentUser } from "@/components/app-shell/current-user-provider";
import { EmptyState } from "@/components/states/empty-state";
import { QueryRegion } from "@/components/states/query-region";
import { AttentionPanel } from "@/components/dashboard/attention-panel";
import { FocusShortcuts } from "@/components/dashboard/focus-shortcuts";
import { FocusSwitcher } from "@/components/my-work/work-list";
import { useFocus, useWorkQueue } from "@/components/my-work/use-work-queue";
import { filterByFocus } from "@/lib/work-queue";
import { BusinessKpiGrid } from "@/components/dashboard/business-kpi-grid";
import { TopSellers } from "@/components/dashboard/top-sellers";
import { SalesTrend } from "@/components/dashboard/sales-trend";
import { PageHeader } from "@/components/layout/page-header";
import { Suspense } from "react";
import { PrototypeVariants } from "@/components/prototype/variant-switcher";
import { useDashboardData } from "@/components/prototype/dashboard-styles/data";
import { EditorialWarm } from "@/components/prototype/dashboard-styles/editorial-warm";
import { Glass } from "@/components/prototype/dashboard-styles/glass";

// PROTOTYPE: dashboard style variants, flip with ?variant= or ←/→ (see
// docs/design/ideation-loop.md). B and E are the candidates; A is the current production Home, kept last for reference.
export default function DashboardPage() {
  return (
    <Suspense>
      <PrototypeVariants
        variants={[
          { key: "B", name: "Editorial, warm", render: () => <StyledVariant view={EditorialWarm} /> },
          { key: "E", name: "Liquid glass", render: () => <StyledVariant view={Glass} /> },
          { key: "A", name: "Current (reference)", render: () => <CurrentDashboard /> },
        ]}
      />
    </Suspense>
  );
}

function StyledVariant({ view: View }: { view: (props: { data: ReturnType<typeof useDashboardData> }) => React.ReactNode }) {
  const data = useDashboardData();
  if (data.loading) return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;
  if (!data.d) return <EmptyState title="No dashboard data" description="Metrics will appear once connectors run." />;
  return <View data={data} />;
}

function CurrentDashboard() {
  const queryApi = useApi();

  const dashboard = useQuery({ queryKey: ["getDashboardBootstrap"], queryFn: ({ signal }) => queryApi.getDashboardBootstrap({ signal }) });
  const { data } = dashboard;
  const { user } = useCurrentUser();
  const wageRange = dashboard.error?.code === "NOT_PERMITTED" ? undefined : data?.topSellers.coverage;

  const labour = useQuery({
    queryKey: ["getLabourSummary", wageRange?.from, wageRange?.to],
    queryFn: ({ signal }) => queryApi.getLabourSummary(wageRange!.from, wageRange!.to, { signal }),
    enabled: !!wageRange && ["OWNER", "MANAGER"].includes(user?.seniority?.trim().toUpperCase() ?? ""),
  });
  const queue = useWorkQueue();
  const [focus, setFocus] = useFocus();

  return (
    <QueryRegion query={dashboard} subject="dashboard data">
    {data ? <div className="flex flex-col gap-6">
      <PageHeader
        title="Home"
        description="Sales and product trends cover completed days. Today's attendance is shown separately."
        actions={<><Button asChild variant="outline" size="sm"><Link href="/my-work">View attention work</Link></Button><FocusSwitcher value={focus} onChange={setFocus} /></>}
      />

      <AttentionPanel
        notices={[
          ...(queue.data?.unavailable.length ? [`Not checked: ${queue.data.unavailable.join(", ")}.`] : []),
          ...(queue.data?.truncated.length ? [`Only the first 200 ${queue.data.truncated.join(" and ")} are included. Additional decisions are not included in this queue.`] : []),
          ...(queue.error ? ["The work queue could not be checked. Retry from My work."] : []),
        ]}
        items={queue.data ? filterByFocus(queue.data.items, focus) : null}
        loading={queue.isPending}
        openConflicts={data.summary.openConflicts}
      />

      <FocusShortcuts focus={focus} />

      <BusinessKpiGrid
        seniority={user?.seniority}
        latestSales={data.latestSales}
        salesTrend={data.salesTrend.points}
        coversToday={data.coversToday}
        foodCost={data.foodCost}
        topSellers={data.topSellers.items}
        topSellerNotices={data.topSellers.notices}
        topSellerScope={wageRange ? `${wageRange.from} to ${wageRange.to}` : undefined}
        labour={{ data: labour.data, loading: labour.isPending, error: labour.error, reload: labour.refetch }}
      />

      <section>
        <SalesTrend points={data.salesTrend.points} notices={data.salesTrend.notices} provenance={data.salesTrend.provenance} />
      </section>

      <TopSellers items={data.topSellers.items} notices={data.topSellers.notices} coverage={data.topSellers.coverage} />

    </div> : <EmptyState title="No dashboard data" description="Metrics will appear once connectors run and conflicts are surfaced." />}
    </QueryRegion>
  );
}
