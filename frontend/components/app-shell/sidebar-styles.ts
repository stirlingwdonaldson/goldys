// The sidebar's ink look, chosen from four compared versions (December 2026): a dark
// panel matching the ink cards on Today, with stone text and orange for the current
// page inside a folder.

const ITEM = "flex h-9 w-full items-center gap-2 rounded-2lg px-2 text-body-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500";
const SUB = "flex h-8 w-full items-center rounded-lg px-2 text-body-regular transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500";

export const SIDEBAR_STYLE = {
  /** The panel itself. */
  surface: "bg-ink! ring-0!",
  /** Group labels ("Read", "Act"…). */
  label: "text-caption-1-medium text-stone/45",
  item: `${ITEM} text-stone/70 hover:bg-white/8 hover:text-stone`,
  itemActive: `${ITEM} bg-white/12 text-stone`,
  icon: "text-stone/60",
  /** The hairline beside a folder's pages. */
  rail: "border-white/12",
  subItem: `${SUB} text-stone/65 hover:text-stone`,
  subActive: `${SUB} text-body-medium text-brand`,
  search: "bg-white/8 text-stone/70",
  footer: "border-white/10 text-stone [&_.bg-muted]:bg-white/12 [&_.text-muted-foreground]:text-stone/55 [&_button]:text-stone [&_button:hover]:bg-white/8",
} as const;
