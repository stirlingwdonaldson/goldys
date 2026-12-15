import type { ReactNode } from "react";
import { InformationHint } from "@/components/data-display/information-hint";
import { cn } from "@/lib/utils";

interface SectionProps {
  title: string;
  description?: ReactNode;
  help?: ReactNode;
  actions?: ReactNode;

  card?: boolean;
  className?: string;
  children: ReactNode;
}

export function Section({ title, description, help, actions, card = false, className, children }: SectionProps) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3", card && "rounded-card bg-card p-6 ring-1 ring-ink/8", className)}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex items-center gap-1"><h2 className="text-xs font-medium uppercase tracking-[0.14em] text-text-secondary">{title}</h2>{help ? <InformationHint label={`About ${title}`}>{help}</InformationHint> : null}</div>
          {description ? <p className="mt-1 text-body-2-regular text-text-secondary">{description}</p> : null}
        </div>
        {actions ? <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
