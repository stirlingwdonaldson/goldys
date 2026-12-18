import { Suspense } from "react";
import { SectionBoundary } from "@/components/states/section-boundary";
import { CardSkeleton } from "@/components/states/section-skeleton";

const OPTIONAL = "[&:not(:has(>:not(template)))]:hidden";

export function TemplateSlot({ name, fallback, children }: {
  name: string;
  fallback?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section aria-label={name} data-slot-name={name} className={fallback === null ? OPTIONAL : undefined}>
      {children == null ? (
        <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">{name}</div>
      ) : (
        <SectionBoundary what={name.toLowerCase()}>
          <Suspense fallback={fallback ?? <CardSkeleton />}>{children}</Suspense>
        </SectionBoundary>
      )}
    </section>
  );
}
