import type { SearchParams } from "nuqs/server";
import { DownloadReport } from "@/components/briefing/download-report";
import { headlineProps } from "@/components/briefing/headline-props";
import { HomeAreas } from "@/components/briefing/home-areas";
import { LastWeekRow } from "@/components/briefing/last-week-row";
import { NeedsYouList } from "@/components/briefing/needs-you-list";
import { RestOfWeekCard } from "@/components/briefing/rest-of-week-card";
import { WhatMoved } from "@/components/briefing/what-moved";
import { SectionCard } from "@/components/layout/section-card";
import { VerdictBlock } from "@/components/metrics/verdict-block";
import { Await } from "@/components/states/await";
import { HomeBriefing } from "@/components/templates/home-briefing";
import { getApi } from "@/lib/api/server";
import { startHomeBriefing, type Tile } from "@/lib/home/briefing";
import { loadUrlState, withUrlState } from "@/lib/url-state/parsers";
import { addDays, venueToday, weekOf } from "@/lib/url-state/period";

const MAX_DOWNLOAD_WEEKS = 13;
const HEADLINE_AREA: Record<Tile["key"], string> = { sales: "/sales", labour: "/labour", prime: "/stock" };

function timeOfDay(iso: string | null): string | undefined {
  if (!iso) return undefined;
  return new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", hour: "numeric", minute: "2-digit" })
    .format(new Date(iso)).replace(" ", "");
}

export default async function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const state = await loadUrlState(searchParams);
  const today = venueToday();
  const period = state.period ?? weekOf(today);
  const home = startHomeBriefing(await getApi(), { period, scope: state.scope, today });
  const hrefFor = (href: string) => withUrlState(href, state);

  return (
    <HomeBriefing
      action={<DownloadReport from={home.window.weeks[0]} weeks={home.window.weeks.length}
        unavailable={home.window.weeks.length > MAX_DOWNLOAD_WEEKS ? `Downloads cover up to ${MAX_DOWNLOAD_WEEKS} weeks` : undefined} />}
      verdict={
        <Await promise={home.verdict}>
          {verdict => <VerdictBlock metrics={verdict.tiles.map(tile => headlineProps(tile, { href: hrefFor(HEADLINE_AREA[tile.key]), updatedAt: timeOfDay(verdict.updatedAt), noteHref: hrefFor }))} />}
        </Await>
      }
      lastWeek={home.window.start === home.lastWeekStart && home.window.end === addDays(home.lastWeekStart, 6) ? null : (
        <Await promise={home.lastWeek}>
          {tiles => (
            <LastWeekRow
              action={<DownloadReport from={home.lastWeekStart} label="Download" variant="outline" />}
              headlines={tiles.map(tile => headlineProps(tile, { href: withUrlState(HEADLINE_AREA[tile.key], { ...state, period: { grain: "week", start: home.lastWeekStart } }) }))}
            />
          )}
        </Await>
      )}
      needsYou={
        <Await promise={home.needsYou}>
          {entries => (
            <SectionCard title="Needs you">
              <NeedsYouList items={entries.map(entry => ({
                id: entry.id,
                title: entry.title,
                detail: entry.detail,
                href: entry.area === "stock" ? hrefFor("/stock") : hrefFor("/data/conflicts"),
              }))} />
            </SectionCard>
          )}
        </Await>
      }
      whatMoved={<Await promise={home.whatMoved}>{model => <WhatMoved model={model} />}</Await>}
      restOfWeek={home.restOfWeek ? (
        <Await promise={home.restOfWeek}>{model => <RestOfWeekCard model={model} stockCoverHref={hrefFor("/stock")} />}</Await>
      ) : null}
      areas={
        <Await promise={home.areas}>
          {figures => (
            <SectionCard title="Areas at a glance">
              <HomeAreas figures={figures} hrefFor={hrefFor} />
            </SectionCard>
          )}
        </Await>
      }
    />
  );
}
