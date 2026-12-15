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
    <section className={cn("flex min-w-0 flex-col gap-3", card && "glass rounded-3xl p-6", className)}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex items-center gap-1"><h2 className="text-lg font-semibold tracking-tight">{title}</h2>{help ? <InformationHint label={`About ${title}`}>{help}</InformationHint> : null}</div>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
