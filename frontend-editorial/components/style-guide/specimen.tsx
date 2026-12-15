import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** One gallery entry: the component's name, where it lives, a line on when to use it, and live examples. */
export function Specimen({
  name,
  path,
  use,
  children,
  className,
  wide = false,
}: {
  name: string;
  path: string;
  use: ReactNode;
  children: ReactNode;
  className?: string;
  /** Span both gallery columns. */
  wide?: boolean;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-3", wide && "lg:col-span-2", className)}>
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-sm font-semibold">{name}</h3>
          <code className="truncate font-mono text-2xs text-muted-foreground" title={path}>{path}</code>
        </div>
        <p className="text-xs text-muted-foreground">{use}</p>
      </div>
      <div className="glass min-w-0 rounded-3xl p-6">{children}</div>
    </div>
  );
}

/** A labelled group of specimens with an anchor for the gallery's contents list. */
export function SpecimenGroup({ id, kicker, title, children }: { id: string; kicker: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-20 flex-col gap-6 pt-2">
      <div className="space-y-1">
        <p className="text-kicker text-muted-foreground">{kicker}</p>
        <h2 id={`${id}-title`} className="text-headline">{title}</h2>
      </div>
      <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">{children}</div>
    </section>
  );
}

/** A labelled colour chip for the token table. */
export function Swatch({ name, token, className }: { name: string; token: string; className: string }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className={cn("size-10 shrink-0 rounded-xl border border-foreground/5 shadow-sm", className)} />
      <span className="min-w-0">
        <span className="block text-sm">{name}</span>
        <code className="block font-mono text-2xs text-muted-foreground">{token}</code>
      </span>
    </div>
  );
}
