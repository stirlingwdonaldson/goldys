import { cn } from "@/lib/utils";

export function GallerySection({ id, title, description, children }: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-6 flex-col gap-5">
      <header className="flex flex-col gap-1 border-b pb-3">
        <h2 id={`${id}-title`} className="text-xl font-semibold">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </header>
      {children}
    </section>
  );
}

export function Specimen({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <p className="font-mono text-xs text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

export function SpecimenGrid({ columns = 2, children }: { columns?: 2 | 3; children: React.ReactNode }) {
  return (
    <div className="@container">
      <div className={cn("grid grid-cols-1 gap-4", columns === 2 ? "@2xl:grid-cols-2" : "@xl:grid-cols-2 @4xl:grid-cols-3")}>{children}</div>
    </div>
  );
}
