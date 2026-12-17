"use client";

import { ActionsSection, ListsSection } from "./actions-section";
import { ChartsSection } from "./charts-section";
import { HeadlineSection } from "./headline-section";
import { PlanSection } from "./plan-section";
import { SizesSection } from "./sizes-section";
import { TablesSection } from "./tables-section";
import { TrustSection } from "./trust-section";

const INDEX = [
  { id: "verdict", label: "Verdict and headline" },
  { id: "trust", label: "Data-trust states" },
  { id: "charts", label: "Charts" },
  { id: "tables", label: "Tables" },
  { id: "lists", label: "Lists" },
  { id: "plan", label: "Plan" },
  { id: "actions", label: "Actions and controls" },
  { id: "sizes", label: "Sizes and densities" },
];

export function ComponentGallery() {
  return (
    <div className="@container flex flex-col gap-10">
      <nav aria-label="Gallery sections" className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">Sample data only. A working reference for the shared components in the restrained glass style.</p>
        <ul className="flex flex-wrap gap-2">
          {INDEX.map(entry => (
            <li key={entry.id}>
              <a href={`#${entry.id}`} className="inline-flex h-7 items-center rounded-full border bg-background px-3 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                {entry.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <HeadlineSection />
      <TrustSection />
      <ChartsSection />
      <TablesSection />
      <ListsSection />
      <PlanSection />
      <ActionsSection />
      <SizesSection />
    </div>
  );
}
