export function TemplateSlot({ name, children }: { name: string; children?: React.ReactNode }) {
  return (
    <section aria-label={name} data-slot-name={name}>
      {children ?? (
        <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">{name}</div>
      )}
    </section>
  );
}
