"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useOptionalCurrentUser } from "@/components/app-shell/current-user-provider";
import { QueryProvider } from "@/lib/query/provider";
import { demoApi } from "@/lib/api/demo";
import { liveApi } from "@/lib/api/live";
import type { Api } from "@/lib/api";

interface DemoModeContextValue {
  demo: boolean;
  setDemo: (demo: boolean) => void;
}

const DemoModeContext = createContext<DemoModeContextValue | null>(null);

export function useDemoMode(): DemoModeContextValue {
  const ctx = useContext(DemoModeContext);
  if (!ctx) throw new Error("useDemoMode must be used within a DemoModeProvider");
  return ctx;
}

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const auth = useOptionalCurrentUser();

  const envDefault = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  const [ready, setReady] = useState(false);
  const [demo, setDemoState] = useState<boolean>(envDefault);

  useEffect(() => {
    const stored = window.localStorage.getItem("goldys-demo-mode");
    if (stored != null) setDemoState(stored === "true");
    setReady(true);
  }, []);

  const setDemo = useCallback((value: boolean) => {
    setDemoState(value);
    window.localStorage.setItem("goldys-demo-mode", String(value));
  }, []);

  const value = useMemo(() => ({ demo, setDemo }), [demo, setDemo]);

  return <DemoModeContext.Provider value={value}>{ready ? <QueryProvider key={`${demo}:${auth?.sessionGeneration ?? 0}:${auth?.status ?? "standalone"}`} enabled={demo || auth?.status === "authenticated"}>{children}</QueryProvider> : null}</DemoModeContext.Provider>;
}

export function useApi(): Api {
  const { demo } = useDemoMode();
  return demo ? demoApi : liveApi;
}
