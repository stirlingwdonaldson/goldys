"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Local explanation, reachable by pointer, keyboard and touch. Material status stays outside. */
export function InformationHint({ label, children }: { label: string; children: ReactNode }) {
  const titleId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);
  return <Popover open={open} onOpenChange={setOpen}>
    <TooltipProvider delayDuration={200}><Tooltip open={hint && !open} onOpenChange={setHint}><TooltipTrigger asChild>
    <PopoverTrigger asChild>
      <Button ref={trigger} variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" aria-label={label} onFocus={() => setHint(true)} onBlur={() => setHint(false)}>
        <Info className="size-4" aria-hidden="true" />
      </Button>
    </PopoverTrigger>
    </TooltipTrigger>{!open ? <TooltipContent>{label}. Open for details.</TooltipContent> : null}</Tooltip></TooltipProvider>
    <PopoverContent onEscapeKeyDown={() => setOpen(false)} onCloseAutoFocus={event => { event.preventDefault(); setHint(false); trigger.current?.focus(); }} align="start" aria-labelledby={titleId} className="max-h-96 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto text-sm">
      <h3 id={titleId} className="mb-2 font-medium">{label}</h3>
      <div className="space-y-2 text-muted-foreground">{children}</div>
    </PopoverContent>
  </Popover>;
}
