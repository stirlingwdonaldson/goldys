import Link from "next/link";
import type { MetricTileProps } from "@/components/metrics/metric-tile";
import type { Tile } from "@/lib/home/briefing";

export function headlineProps(tile: Tile, { href, updatedAt, noteHref }: {
  href?: string;
  updatedAt?: string;
  noteHref?: (href: string) => string;
}): Omit<MetricTileProps, "size"> {
  const note = tile.note;
  return {
    label: tile.label,
    unit: tile.unit,
    polarity: tile.polarity,
    figure: tile.figure,
    comparisons: tile.comparisons,
    qualification: tile.qualification,
    href,
    updatedAt,
    note: note ? (
      note.href
        ? <Link href={noteHref ? noteHref(note.href) : note.href} className="text-primary underline-offset-4 hover:underline">{note.text}</Link>
        : note.text
    ) : undefined,
  };
}
