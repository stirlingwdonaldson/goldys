"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ASK_HREF } from "@/lib/nav";
import { useAskSession, type AskSession } from "./ask-session";

interface AskPanelContextValue {
  available: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
}

const AskPanelContext = createContext<AskPanelContextValue | null>(null);
const AskSessionContext = createContext<AskSession | null>(null);

export function useAskSessionContext(): AskSession {
  const context = useContext(AskSessionContext);
  if (!context) throw new Error("useAskSessionContext must be used within AskPanelProvider");
  return context;
}

export function useAskPanel(): AskPanelContextValue {
  const context = useContext(AskPanelContext);
  if (!context) throw new Error("useAskPanel must be used within AskPanelProvider");
  return context;
}

export function AskPanelProvider({ children }: { children: React.ReactNode }) {
  const available = usePathname() !== ASK_HREF;
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen(current => !current), []);
  const session = useAskSession();

  useEffect(() => {
    if (!available) return;
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        toggle();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [available, toggle]);

  const value = useMemo(() => ({ available, open: available && open, setOpen, toggle }), [available, open, toggle]);
  return (
    <AskPanelContext.Provider value={value}>
      <AskSessionContext.Provider value={session}>{children}</AskSessionContext.Provider>
    </AskPanelContext.Provider>
  );
}
