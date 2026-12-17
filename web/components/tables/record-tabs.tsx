"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface RecordTab {
  value: string;
  label: string;
  href: string;
  count?: number | null;
}

export function RecordTabs({ tabs, value, label }: { tabs: readonly RecordTab[]; value: string; label: string }) {
  return (
    <Tabs value={value}>
      <TabsList aria-label={label} className="max-w-full justify-start overflow-x-auto">
        {tabs.map(tab => (
          <TabsTrigger key={tab.value} value={tab.value} nativeButton={false} render={<Link href={tab.href} scroll={false} />}>
            {tab.label}
            {tab.count ? <Badge variant="secondary" className="tabular-nums">{tab.count.toLocaleString("en-AU")}</Badge> : null}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
