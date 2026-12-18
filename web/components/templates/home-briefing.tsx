import { CardSkeleton, MetricsSkeleton } from "@/components/states/section-skeleton";
import { PageHeader } from "./page-header";
import { TemplateSlot } from "./template-slot";

export interface HomeBriefingSlots {
  action?: React.ReactNode;
  verdict?: React.ReactNode;
  lastWeek?: React.ReactNode | null;
  needsYou?: React.ReactNode;
  whatMoved?: React.ReactNode;
  restOfWeek?: React.ReactNode | null;
  areas?: React.ReactNode;
}

export function HomeBriefing(slots: HomeBriefingSlots) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Home" action={slots.action} />
      <TemplateSlot name="Verdict" fallback={<MetricsSkeleton size="lg" />}>{slots.verdict}</TemplateSlot>
      {slots.lastWeek === null ? null : (
        <TemplateSlot name="Last week, closed" fallback={<CardSkeleton title="Last week" size="sm" />}>{slots.lastWeek}</TemplateSlot>
      )}
      <TemplateSlot name="Needs you" fallback={<CardSkeleton title="Needs you" height="sm" />}>{slots.needsYou}</TemplateSlot>
      <TemplateSlot name="What moved" fallback={<CardSkeleton title="What moved" />}>{slots.whatMoved}</TemplateSlot>
      {slots.restOfWeek === null ? null : (
        <TemplateSlot name="Rest of the week" fallback={<CardSkeleton title="Rest of the week" />}>{slots.restOfWeek}</TemplateSlot>
      )}
      <TemplateSlot name="Areas at a glance" fallback={<CardSkeleton title="Areas at a glance" />}>{slots.areas}</TemplateSlot>
    </div>
  );
}
