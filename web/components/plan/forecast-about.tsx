import { PageNotes } from "@/components/layout/page-notes";
import type { ForecastRun } from "@/lib/api/types";
import { DATA_GAPS } from "@/lib/notes";

export function ForecastAbout({ run }: { run: ForecastRun | null }) {
  return (
    <PageNotes title="About this forecast" groups={[
      { title: DATA_GAPS, notes: run?.dataGaps ?? [] },
      { title: "Model", notes: run?.modelNotes ?? run?.notices ?? [] },
    ]} />
  );
}
