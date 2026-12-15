import type { ReactNode } from "react";

import { InformationHint } from "@/components/data-display/information-hint";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  help?: ReactNode;

  actions?: ReactNode;

  status?: ReactNode;
}

export function PageHeader({ title, description, help, actions, status }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end gap-4 pb-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-headline md:text-4xl md:leading-tight md:tracking-tight">{title}</h1>
          {help ? <InformationHint label={`About ${title}`}>{help}</InformationHint> : null}
          {status}
        </div>
        {description ? <p className="mt-1.5 max-w-prose text-base leading-relaxed text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
