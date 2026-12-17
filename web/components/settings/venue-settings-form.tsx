"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { VenueHours, VenueSettings } from "@/lib/api/types";
import { closesOvernight, dayLabel, venueSettingsFromForm, venueSettingsProblem } from "@/lib/settings/venue";

function DayRow({ initial }: { initial: VenueHours }) {
  const [closed, setClosed] = useState(initial.closed);
  const [opensAt, setOpensAt] = useState(initial.opensAt ?? "12:00");
  const [closesAt, setClosesAt] = useState(initial.closesAt ?? "23:00");
  const label = dayLabel(initial.day);
  return (
    <div role="row" className="grid grid-flow-row-dense grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-2 @md:grid-cols-[7rem_8rem_8rem_3.5rem_auto]">
      <span role="rowheader" className="text-sm font-medium">
        <abbr title={label} className="no-underline @md:hidden">{label.slice(0, 3)}</abbr>
        <span className="hidden @md:inline">{label}</span>
      </span>
      {closed ? (
        <span role="cell" className="col-span-2 text-sm text-muted-foreground @md:col-span-3">Closed</span>
      ) : (
        <>
          <span role="cell" className="min-w-0">
            <Input name={`${initial.day}.opensAt`} type="time" required value={opensAt} aria-label={`${label} opens`}
              onChange={event => setOpensAt(event.target.value)} className="min-w-0 px-2 text-sm tabular-nums" />
          </span>
          <span role="cell" className="min-w-0">
            <Input name={`${initial.day}.closesAt`} type="time" required value={closesAt} aria-label={`${label} closes`}
              onChange={event => setClosesAt(event.target.value)} className="min-w-0 px-2 text-sm tabular-nums" />
          </span>
          <span role="cell" className="col-start-3 text-xs text-muted-foreground empty:hidden @md:col-start-auto @md:empty:block">
            {closesOvernight(opensAt, closesAt) ? "+1 day" : null}
          </span>
        </>
      )}
      <span role="cell" className="col-start-2 @md:col-start-auto">
        <Field orientation="horizontal">
          <Checkbox id={`${initial.day}-closed`} name={`${initial.day}.closed`} checked={closed} onCheckedChange={setClosed} />
          <FieldLabel htmlFor={`${initial.day}-closed`} className="font-normal">Closed</FieldLabel>
        </Field>
      </span>
    </div>
  );
}

export function VenueSettingsForm({ settings }: { settings: VenueSettings }) {
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <form method="post" action="/settings/venue/save" onSubmit={event => {
      const entered = venueSettingsFromForm(new FormData(event.currentTarget));
      const found = entered ? venueSettingsProblem(entered) : null;
      setProblem(found);
      if (found) event.preventDefault();
    }}>
      <input type="hidden" name="revision" value={settings.revision} />
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="venue-address">Address</FieldLabel>
          <Input id="venue-address" name="address" defaultValue={settings.address} required maxLength={500} />
        </Field>
        <div role="table" aria-label="Opening hours" className="@container flex flex-col divide-y">
          <div role="rowgroup">
            <div role="row" className="hidden pb-1 text-xs text-muted-foreground @md:grid @md:grid-cols-[7rem_8rem_8rem_3.5rem_auto] @md:gap-x-3">
              <span role="columnheader">Opening hours</span>
              <span role="columnheader">Opens</span>
              <span role="columnheader">Closes</span>
            </div>
          </div>
          <div role="rowgroup" className="flex flex-col divide-y">
            {settings.hours.map(hours => <DayRow key={hours.day} initial={hours} />)}
          </div>
        </div>
        {problem ? <FieldError>{problem}</FieldError> : null}
        <div>
          <Button type="submit">Save</Button>
        </div>
      </FieldGroup>
    </form>
  );
}
