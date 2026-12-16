"use client";

import { AskPanel } from "@/components/ask/ask-panel";
import { AskPanelProvider } from "@/components/ask/ask-panel-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import type { CurrentUser } from "@/lib/api";
import { AppSidebar } from "./app-sidebar";
import { SiteHeader } from "./site-header";

export function AppShell({ user, demo, children }: { user: CurrentUser; demo: boolean; children: React.ReactNode }) {
  return (
    <div className="[--header-height:calc(--spacing(14))]">
      <SidebarProvider className="flex flex-col">
        <AskPanelProvider>
          <SiteHeader demo={demo} />
          <div className="flex flex-1">
            <AppSidebar user={user} />
            <SidebarInset className="min-w-0">
              <div className="flex-1 p-6">{children}</div>
            </SidebarInset>
            <AskPanel />
          </div>
        </AskPanelProvider>
      </SidebarProvider>
    </div>
  );
}
