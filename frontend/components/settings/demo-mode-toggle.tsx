"use client";

import { useDemoMode } from "@/lib/demo-mode";
import { Switch } from "@/components/ui/switch";

export function DemoModeToggle() {
  const { demo, setDemo } = useDemoMode();

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium">Demo data</p>
        <p className="text-sm text-muted-foreground">
          Use sample data instead of the live backend.
        </p>
      </div>
      <Switch checked={demo} onCheckedChange={setDemo} aria-label="Demo data" />
    </div>
  );
}
