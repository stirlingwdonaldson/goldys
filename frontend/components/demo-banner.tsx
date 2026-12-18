"use client";

import { FlaskConical } from "lucide-react";
import { useDemoMode } from "@/lib/demo-mode";

export function DemoBanner() {
  const { demo } = useDemoMode();
  if (!demo) return null;
  return (
    <div className="mx-4 mt-4 flex items-center gap-2 self-start whitespace-nowrap rounded-full bg-brand/16 px-4 py-2 text-caption-1-medium text-text-primary md:mx-10">
      <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">
        Demo data<span className="hidden sm:inline"> — not production. Toggle demo mode in Settings.</span>
      </span>
    </div>
  );
}
