import Link from "next/link";

export interface SettingsSectionLink {
  id: string;
  label: string;
}

/** Short in-page navigation for Settings: one link per section, kept in view while the sections scroll. */
export function SettingsNav({ sections }: { sections: SettingsSectionLink[] }) {
  return (
    <nav aria-label="Settings sections" className="lg:sticky lg:top-8 lg:self-start">
      <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-0.5">
        {sections.map(section => (
          <li key={section.id}>
            <Link href={`#${section.id}`} className="block rounded-lg px-4 py-2 text-sm text-text-secondary transition-colors hover:bg-muted/60 hover:text-text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              {section.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
