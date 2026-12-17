"use client";

import { RiArrowGoBackLine, RiPlugLine } from "@remixicon/react";
import { useState } from "react";
import { SelectControl } from "@/components/controls/select-control";
import { UnitInput } from "@/components/controls/unit-input";
import { WeekdayPicker } from "@/components/controls/weekday-picker";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup, FieldSet, FieldLegend } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { describeScenario, WEEKDAYS, type Scenario } from "@/lib/plan/scenario";

const SESSION_DAYS = [{ value: "none", label: "None" }, ...WEEKDAYS.map((day, index) => ({ value: String(index), label: day }))];

export const PENDING_LEVERS = [
  { label: "Spend per head", needs: "Needs a count of guests served" },
  { label: "Labour hours or rates", needs: "Needs labour targets and a labour forecast" },
  { label: "Save and compare", needs: "Needs scenarios stored in Goldy's" },
] as const;

export function ScenarioLevers({ scenario, onChange, onReset }: {
  scenario: Scenario;
  onChange: (change: Partial<Scenario>) => void;
  onReset: () => void;
}) {
  const [version, setVersion] = useState(0);
  const number = (key: keyof Scenario) => (value: number | null) => onChange({ [key]: value ?? 0 });
  const changed = describeScenario(scenario).length > 0;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-semibold">Assumptions</CardTitle>
        <CardAction>
          <Button variant="ghost" size="sm" disabled={!changed} onClick={() => { onReset(); setVersion(next => next + 1); }}>
            <RiArrowGoBackLine aria-hidden data-icon="inline-start" />
            Reset
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent key={version} className="flex flex-col gap-6">
        <FieldSet>
          <FieldLegend variant="label">Prices</FieldLegend>
          <FieldGroup className="grid grid-cols-2 gap-3">
            <UnitInput id="scenario-food-price" label="Food" unit="percent" required={false} defaultValue={scenario.foodPrice || null} onValueChange={number("foodPrice")} />
            <UnitInput id="scenario-bev-price" label="Bev" unit="percent" required={false} defaultValue={scenario.bevPrice || null} onValueChange={number("bevPrice")} />
            <UnitInput id="scenario-drop-off" label="Fewer items sold" unit="percent" required={false} className="col-span-2"
              defaultValue={scenario.dropOff || null} onValueChange={number("dropOff")}
              description="How much less people buy because of the new prices." />
          </FieldGroup>
        </FieldSet>
        <Separator />
        <FieldSet>
          <FieldLegend variant="label">Traffic</FieldLegend>
          <FieldGroup className="gap-3">
            <UnitInput id="scenario-traffic" label="Change in trade" unit="percent" required={false} defaultValue={scenario.traffic || null} onValueChange={number("traffic")} />
            <WeekdayPicker id="scenario-traffic-days" label="On" value={scenario.trafficDays} onValueChange={trafficDays => onChange({ trafficDays })} />
          </FieldGroup>
        </FieldSet>
        <Separator />
        <FieldSet>
          <FieldLegend variant="label">New trading session</FieldLegend>
          <FieldGroup className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <SelectControl id="scenario-session-day" label="Every" options={SESSION_DAYS}
                value={scenario.sessionDay === null ? "none" : String(scenario.sessionDay)}
                onValueChange={value => onChange({ sessionDay: value === "none" ? null : Number(value) })} />
            </div>
            <UnitInput id="scenario-session-covers" label="Covers" unit="count" required={false} defaultValue={scenario.sessionCovers || null} onValueChange={value => onChange({ sessionCovers: Math.max(0, Math.round(value ?? 0)) })} />
            <UnitInput id="scenario-session-spend" label="Spend a head" unit="currency" required={false} defaultValue={scenario.sessionSpend || null} onValueChange={value => onChange({ sessionSpend: Math.max(0, value ?? 0) })} />
          </FieldGroup>
        </FieldSet>
        <Separator />
        <section aria-labelledby="scenario-pending" className="flex flex-col gap-2">
          <h3 id="scenario-pending" className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <RiPlugLine aria-hidden className="size-4" />
            Not yet available
          </h3>
          <dl className="flex flex-col gap-2">
            {PENDING_LEVERS.map(lever => (
              <div key={lever.label} className="flex flex-col">
                <dt className="text-sm">{lever.label}</dt>
                <dd className="text-xs text-muted-foreground">{lever.needs}</dd>
              </div>
            ))}
          </dl>
        </section>
      </CardContent>
    </Card>
  );
}
