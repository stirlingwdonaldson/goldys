import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BookOpen,
  Boxes,
  CalendarDays,
  ChefHat,
  ClipboardList,
  Database,
  Inbox,
  LayoutGrid,
  LineChart,
  MessagesSquare,
  Network,
  Newspaper,
  Package,
  ReceiptText,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  Shapes,
  Star,
  Trash2,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Workflow,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  keywords?: string[];
  /** A desk's pages. The parent's href is the desk's front page. */
  children?: NavItem[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
  comingSoon?: boolean;
  /** Closed unless it holds the current page or something failing. */
  collapsible?: boolean;
}

/*
 * Editorial prototype: navigation by job rather than by data source (REDESIGN.md).
 * Read → Act → Desks → Back office. Every existing route stays reachable.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Read",
    items: [
      { title: "Today", href: "/dashboard", icon: Newspaper, keywords: ["home", "dashboard", "overview", "kpi", "front page"] },
      { title: "The week", href: "/weekly-report", icon: CalendarDays, keywords: ["weekly report", "kpi", "spreadsheet", "excel", "export"] },
      { title: "Outlook", href: "/forecasting", icon: LineChart, keywords: ["forecast", "predict", "timesfm", "revenue", "ahead"] },
    ],
  },
  {
    label: "Act",
    items: [
      { title: "Needs you", href: "/my-work", icon: Inbox, keywords: ["my work", "inbox", "tasks", "alerts", "attention", "to do", "queue"] },
      { title: "Reconciliation", href: "/reconciliation", icon: Scale, keywords: ["conflicts", "exceptions", "overrides", "decisions"] },
      { title: "Ask Goldy’s", href: "/ask-goldys", icon: MessagesSquare, keywords: ["ask", "chat", "investigations"] },
    ],
  },
  {
    label: "Desks",
    items: [
      {
        title: "Sales",
        href: "/sales",
        icon: TrendingUp,
        keywords: ["revenue", "takings"],
        children: [
          { title: "Overview", href: "/sales", icon: TrendingUp, keywords: ["revenue", "takings"] },
          { title: "Sales detail", href: "/sales-detail", icon: ReceiptText, keywords: ["payments", "voids", "deleted orders", "sale items", "line items", "tenders"] },
        ],
      },
      {
        title: "Floor",
        href: "/reservations",
        icon: UtensilsCrossed,
        keywords: ["front of house", "service"],
        children: [
          { title: "Reservations", href: "/reservations", icon: CalendarDays, keywords: ["covers", "bookings", "opentable", "venue"] },
          { title: "Reviews", href: "/reviews", icon: Star, keywords: ["reputation", "sentiment", "ratings", "feedback", "opentable", "google"] },
        ],
      },
      {
        title: "Kitchen",
        href: "/kitchen",
        icon: ChefHat,
        keywords: ["food cost", "stock", "suppliers"],
        children: [
          { title: "Overview", href: "/kitchen", icon: ChefHat, keywords: ["food cost", "stock", "suppliers"] },
          { title: "Stock cover", href: "/stock-cover", icon: Boxes, keywords: ["stock forecast", "shortfall", "run out", "reorder", "kegs", "top items", "inventory"] },
          { title: "Stocktakes", href: "/stocktakes", icon: ClipboardList, keywords: ["stock count", "stock on hand", "inventory", "count", "variance"] },
          { title: "Wastage", href: "/wastage", icon: Trash2, keywords: ["waste", "spoilage", "thrown out", "reasons", "cost of waste"] },
          { title: "Invoices", href: "/invoices", icon: ReceiptText, keywords: ["supplier invoices", "pdf", "purchases", "documents"] },
          { title: "Products", href: "/products", icon: Package, keywords: ["catalogue", "categories", "classification", "menu"] },
          { title: "Recipes", href: "/recipes", icon: BookOpen, keywords: ["costing", "recipe evidence"] },
        ],
      },
      { title: "Labour", href: "/staff", icon: Users, keywords: ["staff", "roster", "wages", "tanda"] },
    ],
  },
  {
    label: "Back office",
    collapsible: true,
    items: [
      { title: "Data health", href: "/data-health", icon: Activity, keywords: ["connectors", "sync", "ingestion"] },
      { title: "Resolution rules", href: "/resolution-rules", icon: ShieldCheck, keywords: ["source priority"] },
      { title: "Data explorer", href: "/data", icon: Database, keywords: ["tables", "raw"] },
      { title: "Logs", href: "/logs", icon: ScrollText, keywords: ["audit", "errors"] },
      { title: "Custom dashboards", href: "/dashboards", icon: LayoutGrid, keywords: ["widgets", "reports"] },
      { title: "Conversations", href: "/conversations", icon: MessagesSquare, keywords: ["ask", "chat", "threads"] },
      { title: "Flow lab", href: "/flow-lab", icon: Workflow, keywords: ["diagrams", "automations", "lineage", "dependencies", "react flow", "workflow"] },
      { title: "Entity map", href: "/entity-map", icon: Network, keywords: ["entities", "relationships", "domain model", "erd", "schema", "3d", "graph"] },
    ],
  },
  {
    label: "Style guide",
    items: [{ title: "Components", href: "/components", icon: Shapes, keywords: ["design system", "gallery", "ui kit", "buttons", "cards", "tables", "charts"] }],
  },
];

export const SETTINGS_ITEM: NavItem = {
  title: "Settings",
  href: "/settings",
  icon: Settings,
  keywords: ["demo mode", "preferences"],
};

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Every navigable page in a group, desks expanded to their pages ("Overview" takes the desk's name). */
export function pagesOf(group: NavGroup): NavItem[] {
  return group.items.flatMap((item) =>
    item.children ? item.children.map((c) => (c.title === "Overview" ? { ...c, title: item.title } : c)) : [item],
  );
}

/** The group, desk and page for the current path, for the header. */
export function findNav(pathname: string): { group: string | null; desk: NavItem | null; item: NavItem } | null {
  for (const group of NAV_GROUPS) {
    for (const top of group.items) {
      const child = top.children?.find((c) => isActive(pathname, c.href));
      if (child) return { group: group.comingSoon ? null : group.label, desk: top, item: child };
      if (!top.children && isActive(pathname, top.href)) return { group: group.comingSoon ? null : group.label, desk: null, item: top };
    }
  }
  if (isActive(pathname, SETTINGS_ITEM.href)) return { group: null, desk: null, item: SETTINGS_ITEM };
  return null;
}
