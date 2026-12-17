import { RiErrorWarningLine } from "@remixicon/react";
import { ChartCard } from "@/components/charts/chart-card";
import { VarianceBridgeChart } from "@/components/charts/variance-bridge-chart";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState } from "@/components/states/empty-state";
import { NotYetAvailable } from "@/components/states/not-yet-available";
import type { WhatMoved as WhatMovedModel } from "@/lib/home/briefing";

const COVERS_NEEDS = "Covers and spend per head need a count of guests served";

export function WhatMoved({ model }: { model: WhatMovedModel }) {
  if (model.kind !== "bridge") {
    return (
      <SectionCard title="What moved">
        <div className="flex flex-col gap-3">
          {model.kind === "notYetAvailable" ? <NotYetAvailable needs={model.needs} /> : <EmptyState message={model.reason} icon={RiErrorWarningLine} />}
          <p className="text-sm text-muted-foreground">{COVERS_NEEDS}.</p>
        </div>
      </SectionCard>
    );
  }
  return (
    <ChartCard title="What moved" description={`From target to actual. ${COVERS_NEEDS}.`} height="md">
      <VarianceBridgeChart
        start={{ label: "Target", value: model.target }}
        steps={model.steps}
        end={{ label: "Actual" }}
        unit="currency"
        ariaLabel={`Target ${Math.round(model.target)}, actual ${Math.round(model.actual)}, explained by ${model.steps.map(step => `${step.label} ${Math.round(step.value)}`).join(", ")}`}
      />
    </ChartCard>
  );
}
