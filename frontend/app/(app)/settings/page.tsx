import { VenueSettingsPanel } from "@/components/settings/venue-settings";
import type { Metadata } from "next";
import Link from "next/link";
import { IdentityCard } from "@/components/app-shell/identity-card";
import { DemoModeToggle } from "@/components/settings/demo-mode-toggle";
import { SettingsNav } from "@/components/settings/settings-nav";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Settings" };

const SECTIONS = [
  { id: "account", label: "Your account" },
  { id: "venue", label: "Venue details" },
  { id: "access", label: "Users and access" },
  { id: "data", label: "Data source" },
];

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Settings" description="Your account, the venue's details, and who can sign in." />
      <div className="grid gap-8 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <SettingsNav sections={SECTIONS} />
        <div className="flex min-w-0 flex-col gap-10">
          <div id="account" className="scroll-mt-8">
            <Section title="Your account" card actions={<Button asChild variant="outline" size="sm"><Link href="/change-password">Change password</Link></Button>}>
              <IdentityCard />
            </Section>
          </div>
          <div id="venue" className="scroll-mt-8">
            <VenueSettingsPanel />
          </div>
          <div id="access" className="scroll-mt-8">
            <Section title="Users and access" description="Create, rename, deactivate and reset owner accounts." card actions={<Button asChild variant="outline" size="sm"><Link href="/settings/users">Manage users</Link></Button>}>
              {null}
            </Section>
          </div>
          <div id="data" className="scroll-mt-8">
            <Section title="Data source" card>
              <DemoModeToggle />
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}
