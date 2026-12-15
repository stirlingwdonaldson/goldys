"use client";

import { useCallback, useEffect, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Prototype-only tooling (see docs/design/ideation-loop.md). Renders one of several
// design variants on an existing route, chosen by `?variant=`, with a floating bar
// and ←/→ keys to flip between them. The bar never renders in production builds.

export interface PrototypeVariant {
  key: string;
  name: string;
  render: () => ReactNode;
}

const SHOW_BAR = process.env.NODE_ENV !== "production";

export function useVariant(keys: string[]): [string, (key: string) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get("variant");
  const current = requested && keys.includes(requested) ? requested : keys[0];

  const select = useCallback(
    (key: string) => {
      const next = new URLSearchParams(params.toString());
      next.set("variant", key);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );
  return [current, select];
}

export function PrototypeVariants({ variants }: { variants: PrototypeVariant[] }) {
  const keys = variants.map((v) => v.key);
  const [current, select] = useVariant(keys);
  const active = variants.find((v) => v.key === current) ?? variants[0];

  return (
    <>
      {active.render()}
      {SHOW_BAR && <VariantBar variants={variants} current={active.key} onSelect={select} />}
    </>
  );
}

function VariantBar({
  variants,
  current,
  onSelect,
}: {
  variants: PrototypeVariant[];
  current: string;
  onSelect: (key: string) => void;
}) {
  const index = variants.findIndex((v) => v.key === current);
  const step = useCallback(
    (delta: number) => onSelect(variants[(index + delta + variants.length) % variants.length].key),
    [index, onSelect, variants],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, select, [contenteditable='true']") || e.metaKey || e.ctrlKey || e.altKey)) return;
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  const active = variants[index];
  return (
    <div
      data-prototype-bar
      className="fixed bottom-5 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-1 rounded-full bg-fuchsia-600 px-1.5 py-1 text-sm text-white shadow-lg ring-2 ring-white"
    >
      <button type="button" aria-label="Previous variant" onClick={() => step(-1)} className="rounded-full p-1.5 hover:bg-white/20">
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-40 px-2 text-center font-medium tabular-nums">
        {active.key} · {active.name}
        <span className="ml-2 text-white/70">
          {index + 1}/{variants.length}
        </span>
      </span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)} className="rounded-full p-1.5 hover:bg-white/20">
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
