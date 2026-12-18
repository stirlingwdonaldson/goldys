import { CollapsibleSectionCard } from "@/components/layout/collapsible-section-card";
import { Qualifications } from "@/components/states/qualifications";
import type { ForecastRun } from "@/lib/api/types";

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function Group({ title, notices }: { title: string; notices: readonly string[] }) {
  if (!notices.length) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-sm font-medium">{title}</h3>
      <Qualifications notices={notices} label={title} />
    </section>
  );
}

export function ForecastAbout({ run }: { run: ForecastRun | null }) {
  const gaps = run?.dataGaps ?? [];
  const model = run?.modelNotes ?? run?.notices ?? [];
  if (!gaps.length && !model.length) return null;
  return (
    <CollapsibleSectionCard title="About this forecast" summary={`${plural(gaps.length + model.length, "note")} on data gaps and the model`}>
      <div className="flex flex-col gap-4">
        <Group title="Data gaps" notices={gaps} />
        <Group title="Model" notices={model} />
      </div>
    </CollapsibleSectionCard>
  );
}
