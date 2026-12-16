"use client";

import { RiLayoutLeftLine, RiQuestionAnswerLine } from "@remixicon/react";
import { useAskPanel } from "@/components/ask/ask-panel-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { useSidebar } from "@/components/ui/sidebar";
import { PeriodSwitcher } from "./period-switcher";
import { ScopeToggle } from "./scope-toggle";

export function SiteHeader({ demo }: { demo: boolean }) {
  const { toggleSidebar } = useSidebar();
  const ask = useAskPanel();
  return (
    <header className="sticky top-0 z-50 flex w-full items-center border-b bg-background">
      <div className="flex h-(--header-height) w-full items-center gap-2 px-4">
        <Button className="h-8 w-8" variant="ghost" size="icon" aria-label="Toggle sidebar" onClick={toggleSidebar}>
          <RiLayoutLeftLine />
        </Button>
        <Separator orientation="vertical" className="mr-2 data-vertical:h-4 data-vertical:self-auto" />
        <PeriodSwitcher />
        <ScopeToggle />
        <div className="ml-auto flex items-center gap-2">
          {demo ? <Badge variant="secondary">Demo data</Badge> : null}
          {ask.available ? (
            <Button variant="outline" aria-pressed={ask.open} onClick={ask.toggle}>
              <RiQuestionAnswerLine data-icon="inline-start" />
              Ask Goldy&apos;s
              <Kbd>⌘J</Kbd>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
