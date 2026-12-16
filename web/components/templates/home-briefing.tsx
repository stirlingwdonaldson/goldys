import { PageHeader } from "./page-header";
import { TemplateSlot } from "./template-slot";

export interface HomeBriefingSlots {
  action?: React.ReactNode;
  verdict?: React.ReactNode;
  lastWeek?: React.ReactNode;
  whatMoved?: React.ReactNode;
  needsYou?: React.ReactNode;
  restOfWeek?: React.ReactNode;
  areas?: React.ReactNode;
}

export function HomeBriefing(slots: HomeBriefingSlots) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Home" action={slots.action} />
      <TemplateSlot name="Verdict">{slots.verdict}</TemplateSlot>
      <TemplateSlot name="Last week, closed">{slots.lastWeek}</TemplateSlot>
      <TemplateSlot name="What moved">{slots.whatMoved}</TemplateSlot>
      <TemplateSlot name="Needs you">{slots.needsYou}</TemplateSlot>
      <TemplateSlot name="Rest of the week">{slots.restOfWeek}</TemplateSlot>
      <TemplateSlot name="Areas at a glance">{slots.areas}</TemplateSlot>
    </div>
  );
}
