"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { ScreenErrorBoundary } from "@/components/states/error-boundary";
import { DemoBanner } from "@/components/demo-banner";
import { AppHeader } from "./app-header";
import { AppSidebar } from "./app-sidebar";
import { CommandPaletteProvider } from "./command-palette";
import { cn } from "@/lib/utils";
import { ShellStatusProvider } from "./shell-status";

interface AppShellProps {
  children: ReactNode;

  defaultSidebarOpen?: boolean;
}

/** Table look under review; ?table=card|frosted|zebra|rows|status picks one while comparing. */
function useTableLook() {
  const look = useSearchParams().get("table") ?? "card";
  useEffect(() => {
    document.documentElement.dataset.tables = look;
  }, [look]);
}

export function AppShell({ children, defaultSidebarOpen = true }: AppShellProps) {
  useTableLook();
  const pathname = usePathname();

  return (
    <ShellStatusProvider>
      <CommandPaletteProvider>
        <SidebarProvider defaultOpen={defaultSidebarOpen} style={{ "--sidebar-width": "17rem" } as CSSProperties} className={pathname === "/ask-goldys" ? "min-h-0 flex-1 overflow-hidden" : undefined}>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-100 focus:rounded-md focus:bg-background focus:p-4" onClick={(event) => { event.preventDefault(); document.getElementById("main-content")?.focus(); }}>Skip to main content</a>
          <AppSidebar />

          <SidebarInset className={cn("min-w-0 overflow-x-clip", pathname === "/ask-goldys" && "min-h-0 overflow-hidden")}>
            <DemoBanner />
            {process.env.NEXT_PUBLIC_WORKSPACE_PREVIEW === "true" ? <p className="bg-status-info-soft px-6 py-2 text-xs text-status-info">Isolated Pi preview · synthetic data only · use synthetic files for testing</p> : null}
            <AppHeader />
            <div id="main-content" tabIndex={-1} className={cn("flex flex-1 flex-col", pathname === "/ask-goldys" ? "min-h-0 overflow-hidden" : "mx-auto w-full max-w-[1440px] gap-8 px-4 pb-16 pt-8 md:px-10")}>

              <ScreenErrorBoundary key={pathname}>{children}</ScreenErrorBoundary>
            </div>
          </SidebarInset>
        </SidebarProvider>
      </CommandPaletteProvider>
    </ShellStatusProvider>
  );
}
