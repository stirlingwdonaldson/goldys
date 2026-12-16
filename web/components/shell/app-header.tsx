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
    <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2">
      <SidebarTrigger />
      <Separator orientation="vertical" className="mx-1 h-4" />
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
    </header>
  );
}
