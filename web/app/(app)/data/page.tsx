import { redirect } from "next/navigation";
import type { SearchParams } from "nuqs/server";
import { loadUrlState, withUrlState } from "@/lib/url-state/parsers";

export default async function DataPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  redirect(withUrlState("/data/review", await loadUrlState(searchParams)));
}
