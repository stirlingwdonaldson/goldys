import { SERIES_COLORS } from "@/components/widgets/chart-style";

export const UNASSIGNED_COLOUR = "var(--color-muted-foreground)";

export function categoryColour(categoryId: string | null): string {
  if (categoryId == null || categoryId === "") return UNASSIGNED_COLOUR;
  let hash = 0;
  for (let i = 0; i < categoryId.length; i += 1) {
    hash = (hash * 31 + categoryId.charCodeAt(i)) % 100003;
  }
  return SERIES_COLORS[hash % SERIES_COLORS.length];
}
