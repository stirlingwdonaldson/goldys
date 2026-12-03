"use client";

import { useState } from "react";
import { ProvenanceView } from "./provenance-view";

interface ProvenancePanelProps {

  metricId: string;

  metricLabel?: string;

  date: string;
}

export function ProvenancePanel({ metricId, metricLabel = metricId, date }: ProvenancePanelProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="text-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="text-xs text-muted-foreground underline underline-offset-2"
      >
        {open ? "Hide provenance" : "Why do I trust this?"}
      </button>
      {open ? (
        <div className="mt-2">
          <ProvenanceView metricId={metricId} metricLabel={metricLabel} date={date} />
        </div>
      ) : null}
    </div>
  );
}
