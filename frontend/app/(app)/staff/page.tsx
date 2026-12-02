"use client";

import { useCurrentUser } from "@/components/app-shell/current-user-provider";
import { StaffPageView } from "@/components/staff/staff-page-view";
import { useApi } from "@/lib/demo-mode";
import { useState } from "react";
import { defaultRange, TimeRangeSelector } from "@/components/ui/time-range-selector";
import { useQuery } from "@tanstack/react-query";

export default function StaffPage() {
  const queryApi = useApi();
  const { user } = useCurrentUser();
  const [range, setRange] = useState(defaultRange);
  const { from, to } = range;
  const labour = useQuery({ queryKey: ["getLabourSummary", from, to], queryFn: ({ signal }) => queryApi.getLabourSummary(from, to, { signal }) });
  return <StaffPageView periodControl={<TimeRangeSelector value={range} onChange={setRange} />} seniority={user?.seniority} labour={{ data: labour.data ?? null, loading: labour.isPending, error: labour.error, reload: () => { void labour.refetch(); } }} />;
}
