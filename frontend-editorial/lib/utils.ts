import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["2xs", "ui", "nav", "kpi", "kicker", "figure", "headline", "display"] }],
      "shadow": [{ shadow: ["panel", "sheet", "pop", "nav-active"] }],
      "text-color": [{ text: ["rule"] }],
      "border-color": [{ border: ["rule"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
