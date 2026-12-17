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
import { HomeBriefing } from "@/components/templates/home-briefing";
import { getApi } from "@/lib/api/server";
import { loadHomeBriefing, type Tile } from "@/lib/home/briefing";
import { loadUrlState, withUrlState } from "@/lib/url-state/parsers";
import { venueToday, weekOf } from "@/lib/url-state/period";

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
  const model = await loadHomeBriefing(await getApi(), { period, scope: state.scope, today });
  const hrefFor = (href: string) => withUrlState(href, state);
  const updatedAt = timeOfDay(model.updatedAt);

  return (
    <HomeBriefing
      action={<DownloadReport from={model.window?.start} unavailable={model.window ? undefined : "Downloads cover one week at a time for now"} />}
      verdict={<VerdictBlock metrics={model.verdict.map(tile => headlineProps(tile, { href: hrefFor(HEADLINE_AREA[tile.key]), updatedAt, noteHref: hrefFor }))} />}
      lastWeek={model.window?.start === model.lastWeek.start ? null : (
        <LastWeekRow
          action={<DownloadReport from={model.lastWeek.start} label="Download" variant="outline" />}
          headlines={model.lastWeek.tiles.map(tile => headlineProps(tile, { href: withUrlState(HEADLINE_AREA[tile.key], { ...state, period: { grain: "week", start: model.lastWeek.start } }) }))}
        />
      )}
      needsYou={
        <SectionCard title="Needs you">
          <NeedsYouList items={model.needsYou.map(entry => ({
            id: entry.id,
            title: entry.title,
            detail: entry.detail,
            href: entry.area === "stock" ? hrefFor("/stock") : hrefFor("/data/conflicts"),
          }))} />
        </SectionCard>
      }
      whatMoved={<WhatMoved model={model.whatMoved} />}
      restOfWeek={model.restOfWeek ? <RestOfWeekCard model={model.restOfWeek} stockCoverHref={hrefFor("/stock")} /> : null}
      areas={
        <SectionCard title="Areas at a glance">
          <HomeAreas figures={model.areas} hrefFor={hrefFor} />
        </SectionCard>
      }
    />
  );
}
