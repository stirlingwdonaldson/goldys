"use client";

import { RiLoader4Line, type RemixiconComponentType } from "@remixicon/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export function PostButton({ action, fields, label, pendingLabel, icon: Icon, hint, disabled = false, variant = "default", pending: forcedPending = false }: {
  action: string;
  fields: Record<string, string>;
  label: string;
  pendingLabel: string;
  icon?: RemixiconComponentType;
  hint?: string;
  disabled?: boolean;
  variant?: "default" | "outline";
  pending?: boolean;
}) {
  const [submitted, setPending] = useState(false);
  const pending = forcedPending || submitted;
  useEffect(() => {
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  return (
    <form method="post" action={action} className="flex flex-col gap-2" onSubmit={() => setPending(true)} aria-busy={pending}>
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <Button type="submit" variant={variant} className="self-start" disabled={disabled || pending}>
        {pending ? <RiLoader4Line data-icon="inline-start" className="animate-spin" /> : Icon ? <Icon data-icon="inline-start" /> : null}
        {pending ? pendingLabel : label}
      </Button>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </form>
  );
}
