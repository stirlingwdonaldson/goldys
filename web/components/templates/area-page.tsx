import { PeriodDownloadReport } from "@/components/briefing/period-download-report";
import { CardSkeleton, MetricsSkeleton } from "@/components/states/section-skeleton";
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
  notes?: React.ReactNode;
}

export function AreaPage(slots: AreaPageSlots) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={slots.title} action={(
        <div className="flex flex-wrap items-center gap-2">
          {slots.action}
          <PeriodDownloadReport />
        </div>
      )} />
      <TemplateSlot name="Area verdict" fallback={<MetricsSkeleton />}>{slots.verdict}</TemplateSlot>
      <TemplateSlot name="Main chart" fallback={<CardSkeleton height="lg" />}>{slots.chart}</TemplateSlot>
      {slots.drivers === false ? null : <TemplateSlot name="Drivers">{slots.drivers}</TemplateSlot>}
      {slots.outOfTarget ? <TemplateSlot name="Out of target" fallback={null}>{slots.outOfTarget}</TemplateSlot> : null}
      <TemplateSlot name="Detail tables" fallback={<CardSkeleton title="Records" />}>{slots.table}</TemplateSlot>
      {slots.underDevelopment}
      {slots.notes ? <TemplateSlot name="About these figures" fallback={null}>{slots.notes}</TemplateSlot> : null}
    </div>
  );
}
