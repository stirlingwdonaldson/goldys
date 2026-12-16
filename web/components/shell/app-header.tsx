"use client";

import { RiQuestionAnswerLine } from "@remixicon/react";
import { useAskPanel } from "@/components/ask/ask-panel-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { PeriodSwitcher } from "./period-switcher";
import { ScopeToggle } from "./scope-toggle";

export function AppHeader({ demo }: { demo: boolean }) {
  const ask = useAskPanel();
  return (
    <header className="@container shrink-0 border-b">
      <div className="flex h-14 items-center gap-1.5 px-3 @lg:gap-2 @lg:px-4">
        <SidebarTrigger />
        <Separator orientation="vertical" className="mx-1 h-4 @max-lg:hidden" />
        <PeriodSwitcher className="min-w-0 shrink" />
        <ScopeToggle className="shrink-0" />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {demo ? <Badge variant="secondary" className="@max-2xl:hidden">Demo data</Badge> : null}
          {ask.available ? (
            <Button variant="outline" aria-pressed={ask.open} onClick={ask.toggle}>
              <RiQuestionAnswerLine data-icon="inline-start" />
              <span className="@max-4xl:sr-only">Ask Goldy&apos;s</span>
              <Kbd className="@max-4xl:hidden">⌘J</Kbd>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
