import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Small label set above a headline or figure. */
export function Kicker({ children, tone = "muted", className }: { children: ReactNode; tone?: "muted" | "ink" | "brand" | "conflict"; className?: string }) {
  return (
    <p
      className={cn(
        "text-kicker",
        tone === "muted" && "text-muted-foreground",
        tone === "ink" && "text-foreground",
        tone === "brand" && "text-foreground before:mr-2 before:inline-block before:size-2 before:rounded-full before:bg-brand before:align-middle",
        tone === "conflict" && "text-status-conflict",
        className,
      )}
    >
      {children}
    </p>
  );
}

const HEADLINE_SIZE = {
  display: "text-display text-gradient-ink",
  headline: "text-headline",
  title: "text-xl font-semibold leading-snug tracking-tight",
} as const;

/** Serif headline. `as` keeps the document outline right while size stays visual. */
export function Headline({
  children,
  as: Tag = "h2",
  size = "headline",
  className,
}: {
  children: ReactNode;
  as?: ElementType;
  size?: keyof typeof HEADLINE_SIZE;
  className?: string;
}) {
  return <Tag className={cn("font-serif text-foreground", HEADLINE_SIZE[size], className)}>{children}</Tag>;
}

/** The standfirst under a headline: one or two sentences of context. */
export function Dek({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("max-w-prose text-lg leading-relaxed text-muted-foreground", className)}>{children}</p>;
}

/** Horizontal rules: hairline between items, heavy above a section, double under the masthead. */
export function Rule({ weight = "hairline", className }: { weight?: "hairline" | "heavy" | "double"; className?: string }) {
  return (
    <hr
      className={cn(
        "border-0",
        weight === "hairline" && "h-px bg-border",
        weight === "heavy" && "h-px bg-rule",
        weight === "double" && "h-px bg-gradient-to-r from-transparent via-foreground/20 to-transparent",
        className,
      )}
    />
  );
}

/** Byline-style metadata row: source, scope, freshness. Items are separated by middots. */
export function Byline({ items, className }: { items: ReactNode[]; className?: string }) {
  const shown = items.filter(Boolean);
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground", className)}>
      {shown.map((item, i) => (
        <span key={i} className="inline-flex items-center gap-2">
          {i > 0 ? <span aria-hidden="true">·</span> : null}
          {item}
        </span>
      ))}
    </p>
  );
}

/** A quoted line pulled out of the page, e.g. a review or an explanation worth reading. */
export function PullQuote({ children, attribution, className }: { children: ReactNode; attribution?: ReactNode; className?: string }) {
  return (
    <figure className={cn("rounded-2xl bg-gradient-to-br from-brand/15 via-white/40 to-transparent p-5", className)}>
      <blockquote className="text-xl font-medium leading-snug tracking-tight">{children}</blockquote>
      {attribution ? <figcaption className="mt-2 text-xs text-muted-foreground">{attribution}</figcaption> : null}
    </figure>
  );
}
