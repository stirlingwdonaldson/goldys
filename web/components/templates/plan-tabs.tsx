"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrlState } from "@/lib/url-state/hooks";
import { PageHeader } from "./page-header";

export const PLAN_TABS = [
  { segment: "targets", label: "Targets" },
  { segment: "scenarios", label: "Scenarios" },
  { segment: "forecast", label: "Forecast" },
] as const;

export function PlanTabs({ children }: { children: React.ReactNode }) {
  const segment = useSelectedLayoutSegment() ?? PLAN_TABS[0].segment;
  const { hrefWithState } = useUrlState();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Plan" />
      <Tabs value={segment}>
        <TabsList>
          {PLAN_TABS.map(tab => (
            <TabsTrigger key={tab.segment} value={tab.segment} nativeButton={false}
              render={<Link href={hrefWithState(`/plan/${tab.segment}`)} />}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {children}
    </div>
  );
}
