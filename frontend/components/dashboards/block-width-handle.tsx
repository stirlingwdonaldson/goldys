"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";

const COLUMNS = 12;

export function BlockWidthHandle({ width, label, min = 3, onChange }: {
  width: number; label: string; min?: number; onChange: (width: number) => void;
}) {
  const drag = useRef<{ startX: number; startWidth: number; column: number } | null>(null);
  const clamp = (value: number) => Math.min(COLUMNS, Math.max(min, value));
  const set = (value: number) => { const next = clamp(value); if (next !== width) onChange(next); };

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const grid = event.currentTarget.closest<HTMLElement>("[data-block-grid]");
    if (!grid) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const gap = Number.parseFloat(getComputedStyle(grid).columnGap) || 0;
    drag.current = { startX: event.clientX, startWidth: width, column: (grid.clientWidth + gap) / COLUMNS };
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.column <= 0) return;
    set(Math.round(active.startWidth + (event.clientX - active.startX) / active.column));
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const next = { ArrowLeft: width - 1, ArrowDown: width - 1, ArrowRight: width + 1, ArrowUp: width + 1, Home: min, End: COLUMNS }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    set(next);
  }

  return <div
    role="slider"
    tabIndex={0}
    aria-label={label}
    aria-orientation="horizontal"
    aria-valuemin={min}
    aria-valuemax={COLUMNS}
    aria-valuenow={width}
    aria-valuetext={`${width} of ${COLUMNS} columns`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={() => { drag.current = null; }}
    onPointerCancel={() => { drag.current = null; }}
    onKeyDown={onKeyDown}
    className={cn(
      "group/handle absolute -right-3.5 top-10 bottom-0 hidden w-3 cursor-col-resize touch-none items-center justify-center md:flex",
      "focus-visible:outline-hidden",
    )}
  >
    <span className="h-10 w-1 rounded-full bg-border opacity-0 transition-opacity group-hover:opacity-100 group-hover/handle:bg-muted-foreground group-focus-visible/handle:bg-ring group-focus-visible/handle:opacity-100" />
  </div>;
}
