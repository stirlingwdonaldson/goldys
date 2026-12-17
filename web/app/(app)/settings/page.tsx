import type { Metadata } from "next";
import Link from "next/link";
import type { SearchParams } from "nuqs/server";
import { CollapsibleSectionCard } from "@/components/layout/collapsible-section-card";
import { SectionCard } from "@/components/layout/section-card";
import { ClassicAppSetting } from "@/components/settings/classic-app-setting";
import { VenueNotice } from "@/components/settings/settings-notice";
import { ThemeSetting } from "@/components/settings/theme-setting";
import { VenueSettingsForm } from "@/components/settings/venue-settings-form";
import { PageHeader } from "@/components/templates/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getApi } from "@/lib/api/server";
import { settle } from "@/lib/settings/load";
import { loadVenueResult } from "@/lib/url-state/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { venue: result } = loadVenueResult(await searchParams);
  const api = await getApi();
  const [venue, users] = await Promise.all([settle(api.getVenueSettings()), settle(api.listUsers())]);
  const active = users.kind === "ok" ? users.value.filter(user => user.active) : [];
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Settings" />
      <SectionCard title="Users"
        action={users.kind === "ok" ? <Link href="/settings/users" className={buttonVariants({ variant: "outline", size: "sm" })}>Manage</Link> : undefined}
        status={users.kind === "denied" ? { kind: "denied", what: "user accounts" } : users.kind === "error" ? { kind: "error", what: "user accounts" } : undefined}>
        <p className="text-sm">{active.map(user => user.displayName).join(", ") || "No active users."}</p>
      </SectionCard>
      <SectionCard title="Theme">
        <ThemeSetting />
      </SectionCard>
      <ClassicAppSetting />
      {venue.kind === "ok" ? (
        <CollapsibleSectionCard title="Venue" summary="Address and opening hours" defaultOpen={result !== null}>
          <div className="flex flex-col gap-4">
            <VenueNotice result={result} />
            <VenueSettingsForm key={venue.value.revision} settings={venue.value} />
          </div>
        </CollapsibleSectionCard>
      ) : (
        <SectionCard title="Venue" status={venue.kind === "denied" ? { kind: "denied", what: "venue details" } : { kind: "error", what: "venue details" }}>
          {null}
        </SectionCard>
      )}
    </div>
  );
}
