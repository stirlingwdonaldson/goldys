"use client";

import { RiArrowDownSLine } from "@remixicon/react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { buttonVariants } from "@/components/ui/button";

export function CollapsibleSectionCard({ title, summary, defaultOpen = false, children }: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} render={<Card />}>
      <CardHeader>
        <CardTitle className="font-semibold">{title}</CardTitle>
        {summary ? <CardDescription>{summary}</CardDescription> : null}
        <CardAction>
          <CollapsibleTrigger aria-label={title} className={buttonVariants({ variant: "ghost", size: "icon-sm", className: "group" })}>
            <RiArrowDownSLine className="transition-transform group-data-[panel-open]:rotate-180" />
          </CollapsibleTrigger>
        </CardAction>
      </CardHeader>
      <CollapsibleContent>
        <CardContent>{children}</CardContent>
      </CollapsibleContent>
    </Collapsible>
  );
}
