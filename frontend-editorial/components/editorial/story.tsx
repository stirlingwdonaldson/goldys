import type { ReactNode } from "react";
import { InformationHint } from "@/components/data-display/information-hint";
import { cn } from "@/lib/utils";
import { Dek, Headline, Kicker } from "./type";

interface StoryProps {
  kicker?: string;
  title: string;
  dek?: ReactNode;
  help?: ReactNode;
  actions?: ReactNode;
  /** `heavy` opens a major section; `hairline` sits inside a column. */
  rule?: "heavy" | "hairline" | "none";
  size?: "headline" | "title";
  className?: string;
  children?: ReactNode;
}

/** A titled section of a page: a glass panel (or a divider inside one), label, headline, optional dek and actions. */
export function Story({ kicker, title, dek, help, actions, rule = "heavy", size = "title", className, children }: StoryProps) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-4",
        // heavy = its own glass panel; hairline = a quiet divider inside one.
        rule === "heavy" && "glass rounded-3xl p-6 md:p-7",
        rule === "hairline" && "border-t border-foreground/5 pt-6",
        className,
      )}
    >
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64 space-y-1">
          {kicker ? <Kicker>{kicker}</Kicker> : null}
          <div className="flex items-center gap-1.5">
            <Headline size={size}>{title}</Headline>
            {help ? <InformationHint label={`About ${title}`}>{help}</InformationHint> : null}
          </div>
          {dek ? <Dek className="text-base">{dek}</Dek> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}
