import { RiArrowRightLine } from "@remixicon/react";
import Link from "next/link";
import { Suspense } from "react";
import type { SearchParams } from "nuqs/server";
import { RankedList, type RankedItem } from "@/components/charts/ranked-list";
import { VarianceBridgeChart } from "@/components/charts/lazy-charts";
import { LabourAheadTable, LabourDaySheet, LabourDaysTable, TeamDaysTable } from "@/components/labour/labour-tables";
import { ShiftsTable } from "@/components/labour/shift-tables";
import { LabourTrend } from "@/components/labour/labour-trend";
import { PageNotes } from "@/components/layout/page-notes";
import { SectionCard } from "@/components/layout/section-card";
import { TabbedCard } from "@/components/layout/tabbed-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { Await } from "@/components/states/await";
import { Notice } from "@/components/states/notice";
import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { RecordTabs } from "@/components/tables/record-tabs";
import { AreaPage } from "@/components/templates/area-page";
import { buttonVariants } from "@/components/ui/button";
import { getApi } from "@/lib/api/server";
import { formatValue } from "@/lib/format";
import { AHEAD_DAYS, LABOUR_METRIC_LABELS, LABOUR_SCOPE, loadLabour, teamName, type GroupRow, type LabourHeadline } from "@/lib/labour/labour";
import { unapprovedSentence } from "@/lib/labour/shifts";
import { navItemFor } from "@/lib/nav";
import { noteGroups } from "@/lib/notes";
import { dayList, type Loaded } from "@/lib/sales/sales";
import { loadLabourRecords, loadUrlState, withLabourState, withUrlState, type LabourTab } from "@/lib/url-state/parsers";
import { venueToday, weekOf } from "@/lib/url-state/period";

const RECORDS_DESCRIPTION: Record<LabourTab, string> = {
  days: "Open a day to see each team and who worked.",
  teams: "Open a day to see each team and who worked.",
  shifts: "Timesheets from Tanda. Shifts awaiting approval are counted and may change.",
  ahead: `The next ${AHEAD_DAYS} days as rostered in Tanda.`,
};

const NOT_FINISHED = "No trading day in this period has finished yet";

function status<T>(loaded: Loaded<T>, what: string, empty?: (value: T) => string | null): SectionStatus {
  if (loaded.kind === "denied") return { kind: "denied", what };
  if (loaded.kind === "error") return { kind: "error", what };
  const message = empty?.(loaded.value);
  return message ? { kind: "empty", message } : { kind: "ready" };
}

function tile(headline: LabourHeadline, size: "md" | "sm") {
  const note = headline.note
    ? headline.note.href
      ? <Link href={headline.note.href} className="text-primary underline-offset-4 hover:underline">{headline.note.text}</Link>
      : headline.note.text
    : undefined;
  return <MetricTile key={headline.label} size={size} label={headline.label} unit={headline.unit} polarity={headline.polarity}
    figure={headline.figure} qualification={headline.qualification} note={note} />;
}

function groupItems(rows: readonly GroupRow[], label: (name: string) => string): RankedItem[] {
  return rows.map(row => ({
    key: row.name,
    label: label(row.name),
    value: row.wages ?? 0,
    display: row.wages === null ? "—" : formatValue(row.wages, "currency"),
    detail: [
      row.percentOfSales === null ? null : `${formatValue(row.percentOfSales, "percent")} of sales`,
      row.workedHours === null ? null : `${formatValue(row.workedHours, "hours")} worked`,
    ].filter(Boolean).join(" · "),
  }));
}

function view<T>(loaded: Loaded<T>, what: string, empty: (value: T) => string | null, render: (value: T) => React.ReactNode) {
  const result = status(loaded, what, empty);
  return result.kind === "ready" && loaded.kind === "ok" ? render(loaded.value) : <SectionStatusView status={result as Exclude<SectionStatus, { kind: "ready" }>} />;
}

export default async function LabourPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, records] = await Promise.all([loadUrlState(searchParams), loadLabourRecords(searchParams)]);
  const today = venueToday();
  const period = state.period ?? weekOf(today);
  const unsplit = state.scope === "both" ? undefined : LABOUR_SCOPE;
  const sections = loadLabour(await getApi(), { period, scope: state.scope, today, shifts: records.tab === "shifts", record: records.record }).then(labourSections);
  const slot = (key: keyof Awaited<typeof sections>) => <Await promise={sections}>{section => section[key]}</Await>;

  return (
    <>
      <AreaPage
        title={navItemFor("/labour")!.label}
        verdict={slot("verdict")}
        chart={slot("chart")}
        drivers={unsplit ? false : slot("drivers")}
        outOfTarget={slot("outOfTarget")}
        table={slot("table")}
        notes={slot("notes")}
      />
      <Suspense>{slot("sheet")}</Suspense>
    </>
  );

  function labourSections(model: Awaited<ReturnType<typeof loadLabour>>) {
    const finished = model.window.cutoff;
    const hrefFor = (tab: LabourTab) => withLabourState("/labour", { ...state, ...records, tab, show: null, record: null });

    const split = (loaded: Loaded<GroupRow[]>, what: string): SectionStatus => !finished ? { kind: "empty", message: NOT_FINISHED }
      : status(loaded, what, rows => rows.some(row => row.wages !== null || row.workedHours !== null) ? null : "No wages recorded in this period");
    const shares = model.departments.kind === "ok" && model.departments.value.some(row => row.percentOfSales !== null);
    const roster = model.roster.kind === "ok" ? model.roster.value : null;
    const rosterStatus: SectionStatus = !finished ? { kind: "empty", message: NOT_FINISHED }
      : status(model.roster, "rostered and worked hours", value => value ? null : "No day has both rostered and worked hours");

    const tabs = [
      { value: "days", label: "Days", href: hrefFor("days") },
      { value: "teams", label: "Teams by day", href: hrefFor("teams") },
      { value: "shifts", label: "Shifts", href: hrefFor("shifts") },
      { value: "ahead", label: "Rostered ahead", href: hrefFor("ahead") },
    ];

    const recordsView = records.tab === "ahead"
      ? view(model.ahead, "the roster", rows => rows.length ? null : `Nothing rostered in the next ${AHEAD_DAYS} days`, rows => <LabourAheadTable rows={rows} />)
      : !finished ? <SectionStatusView status={{ kind: "empty", message: NOT_FINISHED }} />
      : records.tab === "teams"
        ? view(model.teamDays, "team-days", rows => rows.length ? null : "No team-days recorded in this period", rows => <TeamDaysTable rows={rows} />)
        : records.tab === "shifts" && model.shifts
          ? view(model.shifts, "who worked each shift", rows => rows.length ? null : "No shifts recorded in this period", rows => <ShiftsTable rows={rows} />)
          : view(model.days, "labour by day", () => null, rows => <LabourDaysTable rows={rows} />);

    const { missing, conflicts, unapproved, incomplete } = model;
    const sheetRows = [...(model.days.kind === "ok" ? model.days.value : []), ...(model.ahead.kind === "ok" ? model.ahead.value : [])];

    return {
      verdict: <MetricGrid>{model.headlines.map(headline => tile(headline, "md"))}</MetricGrid>,
      notes: <PageNotes groups={noteGroups([{ title: "How these are measured", notes: model.notices }], LABOUR_METRIC_LABELS)} />,
      chart: unsplit ? (
        <Notice tone="info">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>{unsplit}, so the trend and breakdown show for Both only.</span>
            <Link href={withLabourState("/labour", { ...state, ...records, scope: "both" })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Show Both<RiArrowRightLine aria-hidden />
            </Link>
          </span>
        </Notice>
      ) : (
        <LabourTrend weeks={model.chart.kind === "ok" ? model.chart.value : []} from={model.chartFrom} status={status(model.chart, "labour by week")} />
      ),
      drivers: unsplit ? false : (
        <div className="@container">
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-3">
            <div className="min-w-0 @3xl:col-span-2">
              <TabbedCard title="Where the wages went" viewKey="split" views={[
                {
                  value: "departments", label: "Departments",
                  description: shares ? "FOH and BOH as a share of net sales. Admin is in neither." : "Share of net sales needs every day's wages and sales.",
                  status: split(model.departments, "the department split"),
                  content: <RankedList caption="Wages by department" items={model.departments.kind === "ok" ? groupItems(model.departments.value, name => name) : []} />,
                },
                {
                  value: "teams", label: "Teams", description: "Wages by Tanda team.",
                  status: split(model.teams, "the team split"),
                  content: <RankedList caption="Wages by team" items={model.teams.kind === "ok" ? groupItems(model.teams.value, teamName) : []} />,
                },
                {
                  value: "roster", label: "Roster to worked", chart: true,
                  description: roster?.left
                    ? `Hours each department added to or took off the roster, on ${roster.paired} team-days with both. ${roster.left} left out.`
                    : "Hours each department added to or took off the roster.",
                  status: rosterStatus,
                  content: roster
                    ? <VarianceBridgeChart start={roster.start} steps={roster.steps} end={{ label: "Worked" }} unit="hours" neutral ariaLabel="Rostered hours to worked hours, by department" />
                    : null,
                },
              ]} />
            </div>
            <div className="grid grid-cols-1 content-start gap-4 @xl:grid-cols-2 @3xl:grid-cols-1">
              {model.perCover.map(headline => tile(headline, "sm"))}
            </div>
          </div>
        </div>
      ),
      outOfTarget: !unsplit && (missing.length || conflicts.length || unapproved.shifts || incomplete.shifts) ? (
        <div className="flex flex-col gap-3">
        {unapproved.shifts ? (
        <Notice tone="caution">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>{unapprovedSentence(unapproved)}</span>
            <Link href={withLabourState("/labour", { ...state, ...records, tab: "shifts", show: "pending", record: null })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Show shifts<RiArrowRightLine aria-hidden />
            </Link>
          </span>
        </Notice>
        ) : null}
        {missing.length || conflicts.length || incomplete.shifts ? (
        <Notice tone="caution">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>
              {missing.length ? `Tanda sent nothing for ${dayList(missing)}, so wages and hours leave ${missing.length === 1 ? "it" : "them"} out. ` : null}
              {incomplete.shifts ? `${incomplete.shifts} ${incomplete.shifts === 1 ? "shift has" : "shifts have"} no clock-off or pay in Tanda (${dayList(incomplete.dates)}), so wages leave ${incomplete.shifts === 1 ? "it" : "them"} out. ` : null}
              {conflicts.length ? `Sources disagree on hours for ${dayList(conflicts)}.` : null}
            </span>
            <Link href={withUrlState(conflicts.length ? "/data/conflicts" : "/data/sources", state)} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Review in Data<RiArrowRightLine aria-hidden />
            </Link>
          </span>
        </Notice>
        ) : null}
        </div>
      ) : null,
      table:
        <SectionCard title="Records" description={RECORDS_DESCRIPTION[records.tab]}>
          <div className="flex flex-col gap-4">
            <RecordTabs label="Labour records" value={records.tab} tabs={tabs} />
            {recordsView}
          </div>
        </SectionCard>
      ,
      sheet: <LabourDaySheet rows={sheetRows} people={model.daySheet} />,
    };
  }
}
