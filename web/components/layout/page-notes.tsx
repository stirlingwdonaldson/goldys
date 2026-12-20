import { CollapsibleSectionCard } from "@/components/layout/collapsible-section-card";
import { Qualifications } from "@/components/states/qualifications";
import { notesSummary, type NoteGroup } from "@/lib/notes";

export function PageNotes({ title = "About these figures", groups }: { title?: string; groups: readonly NoteGroup[] }) {
  const shown = groups.filter(group => group.notes.length);
  if (!shown.length) return null;
  return (
    <CollapsibleSectionCard title={title} summary={notesSummary(shown)}>
      <div className="flex flex-col gap-4">
        {shown.map(group => (
          <section key={group.title} className="flex flex-col gap-1.5">
            <h3 className="text-sm font-medium">{group.title}</h3>
            <Qualifications notices={group.notes} label={group.title} />
          </section>
        ))}
      </div>
    </CollapsibleSectionCard>
  );
}
