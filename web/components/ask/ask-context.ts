"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { ASK_HREF, navItemFor } from "@/lib/nav";
import { useAskFrom, useUrlState } from "@/lib/url-state/hooks";
import { periodLabel, samePeriod } from "@/lib/url-state/period";
import type { AskContext } from "./ask-request";

const SCOPE_LABELS = { food: "Food", bev: "Bev", both: "Food and Bev" } as const;

export function useAskContext(): AskContext {
  const pathname = usePathname();
  const from = useAskFrom();
  const { period, scope } = useUrlState();
  const page = pathname === ASK_HREF ? (from?.startsWith("/") && !from.startsWith("//") ? from : ASK_HREF) : pathname;
  return useMemo(() => ({ page, period, scope }), [page, period, scope]);
}

export function pageLabel(page: string): string | null {
  if (page === ASK_HREF) return null;
  return navItemFor(page)?.label ?? null;
}

export function contextDifference(asked: AskContext, current: AskContext, today: string): string[] {
  const parts: string[] = [];
  const page = pageLabel(asked.page);
  if (page && asked.page !== current.page) parts.push(page);
  if (!samePeriod(asked.period, current.period)) parts.push(periodLabel(asked.period, today));
  if (asked.scope !== current.scope) parts.push(SCOPE_LABELS[asked.scope]);
  return parts;
}
