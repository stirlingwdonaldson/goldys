import { redirect } from "next/navigation";
import type { SearchParams } from "nuqs/server";
import { loadUrlState, withUrlState } from "@/lib/url-state/parsers";

export default async function PlanPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  redirect(withUrlState("/plan/targets", await loadUrlState(searchParams)));
}
