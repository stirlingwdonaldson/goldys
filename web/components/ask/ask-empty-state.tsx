"use client";

import { usePathname } from "next/navigation";
import { UnderDevelopment } from "@/components/states/under-development";
import { ASK_HREF, navItemFor } from "@/lib/nav";
import { useAskFrom, useUrlState } from "@/lib/url-state/hooks";
import { periodLabel } from "@/lib/url-state/period";

const SCOPE_LABELS = { food: "Food", bev: "Bev", both: "Food and Bev" } as const;

export function AskEmptyState() {
  const pathname = usePathname();
  const from = useAskFrom();
  const { period, scope, today } = useUrlState();
  const page = navItemFor(pathname === ASK_HREF && from ? from : pathname);
  const context = [page && page.href !== ASK_HREF ? page.label : null, periodLabel(period, today), SCOPE_LABELS[scope]]
    .filter(Boolean).join(" · ");
  return (
    <UnderDevelopment title={context} description="Answers questions about the page, period and Food/Bev/Both you are viewing." />
  );
}
