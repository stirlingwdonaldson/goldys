"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import type { Api, VenueSettings } from "@/lib/api/types";
import { Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { PermissionDenied } from "@/components/states/permission-denied";

export function VenueSettingsPanel() {
  const api = useApi();
  const query = useQuery({ queryKey: ["venueSettings"], queryFn: ({ signal }) => api.getVenueSettings({ signal }), retry: false });
  const client = useQueryClient();
  if (query.isPending) return <LoadingState rows={3} />;
  if (query.error?.code === "NOT_PERMITTED") return <PermissionDenied subject="venue settings" />;
  if (query.isLoadingError) return <ErrorState title="Couldn't load venue details" message={query.error.message} onRetry={query.refetch} />;
  return query.data ? <VenueSettingsForm initial={query.data} api={api} onSaved={value => client.setQueryData(["venueSettings"], value)} /> : null;
}

export function VenueSettingsForm({ initial, api, onSaved }: { initial: VenueSettings; api: Pick<Api, "saveVenueSettings">; onSaved: (settings: VenueSettings) => void }) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  function updateDay(index: number, patch: Partial<VenueSettings["hours"][number]>) {
    setSaved(false);
    setDraft(current => ({ ...current, hours: current.hours.map((day, i) => i === index ? { ...day, ...patch } : day) }));
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError(null); setSaved(false);
    try {
      const result = await api.saveVenueSettings(draft);
      setDraft(result); setSaved(true); onSaved(result);
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't save venue details. Try again."); }
    finally { setSaving(false); }
  }
  return <Section title="Venue" description="Public address and regular opening hours · Australia/Melbourne" help={<p>These hours describe when the venue opens. Reporting-day attribution is managed separately. Holiday and special-event overrides are not included.</p>} card>
    <form onSubmit={save} className="space-y-5">
      <fieldset disabled={saving} className="space-y-5">
        <div className="space-y-2"><Label htmlFor="venue-address">Address</Label><Input id="venue-address" value={draft.address} required maxLength={500} onChange={e => { setSaved(false); setDraft({ ...draft, address: e.target.value }); }} /></div>
        <div className="divide-y">
          {draft.hours.map((hours, index) => {
            const label = hours.day[0] + hours.day.slice(1).toLowerCase();
            return <fieldset key={hours.day} className="flex flex-wrap items-end gap-4 py-3">
              <legend className="sr-only">{label} opening hours</legend>
              <p className="w-24 self-center text-sm font-medium">{label}</p>
              <div className="flex items-center gap-2 self-center"><Checkbox id={`closed-${hours.day}`} checked={hours.closed} onCheckedChange={checked => updateDay(index, checked ? { closed: true, opensAt: null, closesAt: null, closesNextDay: false } : { closed: false, opensAt: "12:00", closesAt: "23:00" })} /><Label htmlFor={`closed-${hours.day}`}>Closed</Label></div>
              {!hours.closed ? <>
                <div className="space-y-1"><Label htmlFor={`open-${hours.day}`}>Opens</Label><Input id={`open-${hours.day}`} aria-label={`${label} opens`} type="time" required value={hours.opensAt ?? ""} onChange={e => updateDay(index, { opensAt: e.target.value })} className="w-32 tabular-nums" /></div>
                <div className="space-y-1"><Label htmlFor={`close-${hours.day}`}>Closes</Label><Input id={`close-${hours.day}`} aria-label={`${label} closes`} type="time" required value={hours.closesAt ?? ""} onChange={e => updateDay(index, { closesAt: e.target.value })} className="w-32 tabular-nums" /></div>
                <div className="flex items-center gap-2 self-center"><Checkbox id={`next-${hours.day}`} checked={hours.closesNextDay} onCheckedChange={checked => updateDay(index, { closesNextDay: checked === true })} /><Label htmlFor={`next-${hours.day}`}>Closes next day</Label></div>
              </> : null}
            </fieldset>;
          })}
        </div>
      </fieldset>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex items-center gap-3"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save venue details"}</Button>{saved ? <p role="status" className="text-sm">Venue details saved.</p> : null}</div>
    </form>
  </Section>;
}
