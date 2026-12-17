"use client";

import { useState } from "react";
import { TimeSelect } from "@/components/controls/time-select";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { VenueHours, VenueSettings } from "@/lib/api/types";
import { closesOvernight, dayLabel, venueSettingsFromForm, venueSettingsProblem } from "@/lib/settings/venue";

const CLOSED = "closed";
const CLOSED_OPTION = [{ value: CLOSED, label: "Closed" }] as const;

function DayRow({ initial }: { initial: VenueHours }) {
  const [closed, setClosed] = useState(initial.closed);
  const [opensAt, setOpensAt] = useState(initial.opensAt ?? "12:00");
  const [closesAt, setClosesAt] = useState(initial.closesAt ?? "23:00");
  const label = dayLabel(initial.day);
  return (
    <div role="row" className="grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-2 @md:grid-cols-[7rem_8rem_8rem_3.5rem]">
      <span role="rowheader" className="text-sm font-medium">
        <abbr title={label} className="no-underline @md:hidden">{label.slice(0, 3)}</abbr>
        <span className="hidden @md:inline">{label}</span>
      </span>
      <span role="cell" className="min-w-0">
        {closed ? <input type="hidden" name={`${initial.day}.closed`} value="on" /> : null}
        <TimeSelect name={`${initial.day}.opensAt`} value={closed ? CLOSED : opensAt} label={`${label} opens`} leadingOptions={CLOSED_OPTION}
          onValueChange={next => {
            setClosed(next === CLOSED);
            if (next !== CLOSED) setOpensAt(next);
          }} />
      </span>
      <span role="cell" className="min-w-0">
        {closed ? null : (
          <TimeSelect name={`${initial.day}.closesAt`} value={closesAt} onValueChange={setClosesAt} label={`${label} closes`} />
        )}
      </span>
      <span role="cell" className="col-start-3 text-xs text-muted-foreground empty:hidden @md:col-start-auto @md:empty:block">
        {!closed && closesOvernight(opensAt, closesAt) ? "+1 day" : null}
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
            <div role="row" className="hidden pb-1 text-xs text-muted-foreground @md:grid @md:grid-cols-[7rem_8rem_8rem_3.5rem] @md:gap-x-3">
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
