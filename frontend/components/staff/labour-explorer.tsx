"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { LabourSummary } from "@/lib/api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Section } from "@/components/layout/section";
import { AnalysisChart } from "@/components/widgets/analysis-chart";
import { AXIS_TICK, CHART_TOOLTIP_PROPS, SERIES_COLORS } from "@/components/widgets/chart-style";
import type { ChartWidget } from "@/components/widgets/types";
import { DataTable } from "@/components/data-table/data-table";
import { numberColumn } from "@/components/data-table/columns";
import { formatHours } from "@/lib/format";
import { LabourSelect } from "./labour-select";
import { labourBuckets, recordedSum, rosterBridge, type Grain } from "./labour-analysis";

export function LabourExplorer({ summary, showWages }: { summary: LabourSummary; showWages: boolean }) {
  const [view, setView] = useState("trend");
  const [team, setTeam] = useState("all");
  const [grain, setGrain] = useState<Grain>("day");
  const [measure, setMeasure] = useState("hours");
  const teams = [...new Set((summary.days ?? []).map(row => row.department))].sort();
  const selectedTeam = teams.includes(team) ? team : "all";
  const rows = (summary.days ?? []).filter(row => row.date >= summary.from && row.date <= summary.to && (selectedTeam === "all" || row.department === selectedTeam));
  const buckets = labourBuckets(rows, summary.from, summary.to, grain);
  const wages = showWages && measure === "wages" && (view === "trend" || view === "teams");
  const rostered = wages ? "scheduledCost" : "scheduledHours";
  const worked = wages ? "actualCost" : "actualHours";
  const bridge = rosterBridge(rows);
  const chart = (id: string, title: string, series: ChartWidget["series"], kind: "LINE" | "BAR" = "LINE"): ChartWidget => ({
    schemaVersion: 2, id, type: "chart", title, kind, series, yFormat: wages ? "currency" : "number", stacked: false, horizontal: false,
  });
  const presentTeams = teams.filter(name => rows.some(row => row.department === name));
  const coverage = rows.filter(row => row[worked] != null).length;
  return <Section title="Explore labour" description="Review the daily pattern, compare teams, or explain the gap against roster.">
    <div className="flex flex-wrap items-end gap-4">
      <LabourSelect label="Team" value={selectedTeam} onChange={setTeam} options={[{ value: "all", label: "All teams" }, ...teams.map(name => ({ value: name, label: name }))]} />
      {view === "trend" ? <LabourSelect label="Time buckets" value={grain} onChange={value => setGrain(value as Grain)} options={[{ value: "day", label: "Daily" }, { value: "week", label: "Weekly · Monday start" }, { value: "month", label: "Monthly" }]} /> : null}
      {showWages && (view === "trend" || view === "teams") ? <LabourSelect label="Measure" value={measure} onChange={setMeasure} options={[{ value: "hours", label: "Hours" }, { value: "wages", label: "Wages" }]} /> : null}
    </div>
    <p className="text-xs text-muted-foreground tabular-nums">{coverage} of {rows.length} returned team-days have {wages ? "recorded wages" : "worked hours"}. Missing dates and teams may not be returned. Weekly and monthly buckets include only dates in the selected period.</p>
    {rows.some(row => row.hasConflict) ? <p className="text-sm text-status-conflict">Some team-days have source conflicts. Review the daily records before relying on comparisons.</p> : null}
    {!rows.length ? <p className="py-6 text-sm text-muted-foreground">No daily team records in this selection. Change the period or team.</p> : <Tabs value={view} onValueChange={setView}>
      <TabsList className="h-auto flex-wrap justify-start" aria-label="Labour analysis views">
        <TabsTrigger value="trend">Over time</TabsTrigger><TabsTrigger value="teams">By team</TabsTrigger><TabsTrigger value="variance">Roster waterfall</TabsTrigger><TabsTrigger value="coverage">Within the day</TabsTrigger>
      </TabsList>
      <TabsContent value="trend"><AnalysisChart widget={chart("labour-trend", wages ? "Rostered and recorded wages" : "Rostered and worked hours", [
        { key: "rostered", label: wages ? "Rostered wages" : "Rostered hours", points: buckets.map(row => ({ x: row.date, y: row[rostered] })) },
        { key: "worked", label: wages ? "Recorded wages" : "Worked hours", points: buckets.map(row => ({ x: row.date, y: row[worked] })) },
      ])} /></TabsContent>
      <TabsContent value="teams"><AnalysisChart widget={chart("labour-teams", wages ? "Wage cost by team" : "Hours by team", [
        { key: "rostered", label: wages ? "Rostered wages" : "Rostered hours", points: presentTeams.map(name => ({ x: name, y: recordedSum(rows.filter(row => row.department === name), rostered) })) },
        { key: "worked", label: wages ? "Recorded wages" : "Worked hours", points: presentTeams.map(name => ({ x: name, y: recordedSum(rows.filter(row => row.department === name), worked) })) },
      ], "BAR")} /><p className="mt-3 text-xs text-muted-foreground">Teams retain their Tanda names. These are recorded subtotals for the selected period, not payroll totals or inferred FOH/BOH groups.</p></TabsContent>
      <TabsContent value="variance"><Section card title="From rostered to worked hours" description="Each floating bar adds or removes a team's hours from the rostered total. More hours are not automatically better or worse.">
        <p className="text-sm text-muted-foreground tabular-nums">Compared on {bridge.paired} matching team-days; {bridge.excluded} excluded because rostered or worked hours are missing.</p>
        {bridge.points.length ? <>
          <div className="h-72 min-w-0" role="img" aria-label="Roster-to-worked hours waterfall; exact figures follow below">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}><BarChart data={bridge.points} accessibilityLayer>
              <CartesianGrid vertical={false} stroke="var(--color-border)" /><XAxis dataKey="label" tick={AXIS_TICK} /><YAxis tick={AXIS_TICK} />
              <Tooltip {...CHART_TOOLTIP_PROPS} formatter={(_value, _name, item) => [formatHours(item.payload.hours), "Hours"]} />
              <Bar dataKey="range" fill={SERIES_COLORS[1]} maxBarSize={56} isAnimationActive={false} />
            </BarChart></ResponsiveContainer>
          </div>
          <DataTable data={bridge.points} columns={[{ accessorKey: "label", header: "Step" }, numberColumn<(typeof bridge.points)[number]>("hours", "Hours / change", row => row.hours, 2)]} pageSize={false} />
        </> : <p className="text-sm text-muted-foreground">A waterfall needs rostered and worked hours for the same team-days. No comparable records are available.</p>}
      </Section></TabsContent>
      <TabsContent value="coverage"><Section card title="Coverage across the day" description="See when shifts overlap and where coverage rises or falls.">
        <p className="max-w-prose text-sm text-muted-foreground">Hourly coverage is unavailable: reporting currently supplies daily team totals, without shift start/end times or breaks. Daily hours cannot tell us how many people were working at a particular time.</p>
        <p className="text-sm">Use Over time for daily coverage and Roster waterfall to explain changes in hours.</p>
      </Section></TabsContent>
    </Tabs>}
  </Section>;
}
