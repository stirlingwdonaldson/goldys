import { PageHeader } from "./page-header";
import { TemplateSlot } from "./template-slot";

export interface AreaPageSlots {
  title: string;
  action?: React.ReactNode;
  verdict?: React.ReactNode;
  chart?: React.ReactNode;
  drivers?: React.ReactNode;
  outOfTarget?: React.ReactNode;
  table?: React.ReactNode;
  underDevelopment?: React.ReactNode;
}

export function AreaPage(slots: AreaPageSlots) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={slots.title} action={slots.action} />
      <TemplateSlot name="Area verdict">{slots.verdict}</TemplateSlot>
      <TemplateSlot name="Main chart">{slots.chart}</TemplateSlot>
      {slots.drivers === false ? null : <TemplateSlot name="Drivers">{slots.drivers}</TemplateSlot>}
      {slots.outOfTarget ? <TemplateSlot name="Out of target">{slots.outOfTarget}</TemplateSlot> : null}
      <TemplateSlot name="Detail tables">{slots.table}</TemplateSlot>
      {slots.underDevelopment}
    </div>
  );
}
