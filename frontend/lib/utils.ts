import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/* Font-size utilities tailwind-merge can't infer: the app's own sizes and
 * BoardUI's composite type scale (text-body-medium, text-caption-1-semibold…).
 * Without these, `text-body-medium` and `text-status-success` would be treated
 * as the same group and one would be dropped. */
const BOARDUI_FAMILIES = [
  "large-title", "display-1", "display-2", "display-3", "display-4",
  "title-1", "title-2", "title-3", "headline", "body", "body-2", "caption-1", "caption-2",
];
const BOARDUI_WEIGHTS = ["regular", "medium", "semibold", "bold"];

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["2xs", "ui", "nav", "kpi", ...BOARDUI_FAMILIES.flatMap((f) => BOARDUI_WEIGHTS.map((w) => `${f}-${w}`))] },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
