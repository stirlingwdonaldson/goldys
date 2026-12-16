"use client";

import { RiQuestionAnswerLine } from "@remixicon/react";
import { useAskPanel } from "@/components/ask/ask-panel-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { PeriodSwitcher } from "./period-switcher";
import { ScopeToggle } from "./scope-toggle";

export function AppHeader({ demo }: { demo: boolean }) {
  const ask = useAskPanel();
  return (
    <header className="@container shrink-0 border-b">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4 py-2 @2xl:flex @2xl:min-h-14">
        <SidebarTrigger />
        <Separator orientation="vertical" className="mx-1 h-4 @max-2xl:hidden" />
        <PeriodSwitcher className="@max-2xl:w-full @max-2xl:justify-start" />
        <ScopeToggle className="@max-2xl:col-span-2 @max-2xl:row-start-2" />
        {demo ? (
          <Badge variant="secondary" className="@max-2xl:col-start-3 @max-2xl:row-start-2 @max-2xl:justify-self-end @2xl:ml-auto">
            Demo data
          </Badge>
        ) : null}
        {ask.available ? (
          <Button variant="outline" aria-pressed={ask.open} onClick={ask.toggle}
            className={cn("@max-2xl:col-start-3 @max-2xl:row-start-1", !demo && "@2xl:ml-auto")}>
            <RiQuestionAnswerLine data-icon="inline-start" />
            <span className="@max-4xl:sr-only">Ask Goldy&apos;s</span>
            <Kbd className="@max-4xl:hidden">⌘J</Kbd>
          </Button>
        ) : null}
      </div>
    </header>
  );
}
