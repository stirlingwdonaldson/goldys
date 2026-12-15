"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button, type ButtonProps } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-dot";
import { StatCard } from "@/components/data-display/stat-card";
import { FigureValue } from "@/components/data-display/figure-value";
import { Sparkline } from "@/components/data-display/sparkline";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { LoadingState } from "@/components/states/loading-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import { AwaitingData } from "@/components/states/awaiting-data";
import { formatCurrency } from "@/lib/format";

// Dev-only design gallery: tokens and shared Goldy's components in one place, so a
// tweak to globals.css or a component shows up here across every state at once.
// See docs/design/ideation-loop.md. 404s in production builds.

const COLOUR_GROUPS: { title: string; tokens: string[] }[] = [
  { title: "Core", tokens: ["background", "foreground", "primary", "brand", "secondary", "muted", "muted-foreground", "border", "ring-3", "destructive"] },
  { title: "Status", tokens: ["status-success", "status-success-soft", "status-conflict", "status-conflict-soft", "status-missing", "status-missing-soft", "status-info", "status-info-soft"] },
  { title: "Source identity", tokens: ["source-lightspeed", "source-lightspeed-soft", "source-ctb", "source-ctb-soft", "source-opentable", "source-opentable-soft", "source-deputy", "source-deputy-soft"] },
  { title: "Charts", tokens: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] },
];

const TYPE_STEPS = ["text-2xs", "text-xs", "text-ui", "text-nav", "text-sm", "text-base", "text-lg", "text-xl", "text-2xl", "text-kpi"];
const BUTTONS: NonNullable<ButtonProps["variant"]>[] = ["default", "brand", "secondary", "outline", "ghost", "destructive", "link"];
const BADGES: NonNullable<BadgeProps["variant"]>[] = ["default", "secondary", "outline", "success", "conflict", "missing", "info", "failed", "neutral", "brand"];
const SPARK = [4210, 3980, 5120, null, 6230, 7110, 5890, 4420, 4870, 5300, 6980, 7420];

export default function DesignGalleryPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="flex flex-col gap-10 pb-24">
      <PageHeader
        title="Design gallery"
        description="Tokens and shared components in every state. Edit globals.css or a component and watch this page update."
        status={<Badge variant="neutral">Dev only</Badge>}
        actions={<Button asChild variant="outline" size="sm"><Link href="/design/example">Variant switcher example</Link></Button>}
      />

      <Section title="Colour tokens" description="From frontend/app/globals.css. Ink, stone and one orange; conflicts are amber, never the brand orange.">
        <div className="grid gap-6">
          {COLOUR_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-ui font-medium text-muted-foreground">{group.title}</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
                {group.tokens.map((token) => (
                  <div key={token} className="overflow-hidden rounded-md border">
                    <div className="h-12" style={{ background: `var(--color-${token})` }} />
                    <div className="px-2 py-1.5 font-mono text-2xs">--{token}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type scale" description="Geist. Figures always use tabular-nums.">
        <div className="grid gap-2">
          {TYPE_STEPS.map((cls) => (
            <div key={cls} className="flex items-baseline gap-4">
              <code className="w-24 shrink-0 font-mono text-2xs text-muted-foreground">{cls}</code>
              <span className={cls}>Net sales $48,210 · Thu 4 Dec</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Buttons" description="Brand gold is for at most one action per screen.">
        <div className="flex flex-wrap items-center gap-3">
          {BUTTONS.map((variant) => <Button key={variant} variant={variant}>{variant}</Button>)}
          <Button size="sm">small</Button>
          <Button disabled>disabled</Button>
        </div>
      </Section>

      <Section title="Badges and status">
        <div className="flex flex-wrap items-center gap-3">
          {BADGES.map((variant) => <Badge key={variant} variant={variant}>{variant}</Badge>)}
        </div>
        <div className="mt-4 flex items-center gap-4 text-ui">
          {(["success", "conflict", "missing", "failed"] as const).map((tone) => (
            <span key={tone} className="flex items-center gap-2"><StatusDot tone={tone} halo />{tone}</span>
          ))}
        </div>
      </Section>

      <Section title="Stat cards" description="Includes a missing value, which must never render as 0.">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4">
          <StatCard label="Net sales" value={formatCurrency(48210)} icon={Banknote} hint="Week to date" spark={SPARK}
            delta={{ label: "+6.2% vs last week", direction: "up", tone: "good" }} />
          <StatCard label="Labour cost" value={formatCurrency(14980)} icon={Users} hint="31.1% of sales"
            delta={{ label: "+2.4 pts", direction: "up", tone: "bad" }} />
          <StatCard label="Covers" value="—" hint="No data from OpenTable"
            qualifications={{ notices: ["OpenTable has not delivered since Tue 2 Dec."] }} />
        </div>
        <div className="mt-4 flex items-center gap-6 text-ui">
          <span>Present: <FigureValue value={1234.5} text={formatCurrency(1234.5)} /></span>
          <span>Missing: <FigureValue value={null} text="" missing="no CTB export" /></span>
          <Sparkline values={SPARK} className="h-8 w-32" />
        </div>
      </Section>

      <Section title="States" description="Absence, failure and denial are first-class visible states.">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-4">
          <div className="rounded-lg border p-4"><LoadingState rows={3} /></div>
          <div className="rounded-lg border p-4"><EmptyState title="No reservations" description="Nothing booked for this range." /></div>
          <div className="rounded-lg border p-4"><ErrorState message="The sales service didn't respond." correlationId="demo-1234" onRetry={() => {}} /></div>
          <div className="rounded-lg border p-4"><PermissionDenied subject="labour costs" /></div>
          <div className="rounded-lg border p-4"><AwaitingData label="Stock counts" description="Weekly stocktake figures" reason="The first count hasn't been uploaded yet." /></div>
        </div>
      </Section>
    </div>
  );
}
