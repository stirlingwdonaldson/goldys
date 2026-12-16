"use client";

import { AskPanel } from "@/components/ask/ask-panel";
import { AskPanelProvider } from "@/components/ask/ask-panel-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import type { CurrentUser } from "@/lib/api";
import { AppHeader } from "./app-header";
import { AppSidebar } from "./app-sidebar";

export function AppShell({ user, demo, sidebarOpen, children }: {
  user: CurrentUser;
  demo: boolean;
  sidebarOpen: boolean;
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      <AskPanelProvider>
        <AppSidebar user={user} />
        <SidebarInset className="min-w-0 bg-transparent">
          <AppHeader demo={demo} />
          <div className="flex-1 p-4 sm:p-6">{children}</div>
        </SidebarInset>
        <AskPanel />
      </AskPanelProvider>
    </SidebarProvider>
  );
}
