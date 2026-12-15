import type { LucideIcon } from "lucide-react";
import {
  Activity,
  CalendarDays,
  ChefHat,
  Database,
  Inbox,
  LayoutGrid,
  LineChart,
  MessagesSquare,
  Network,
  Newspaper,
  Scale,
  ScrollText,
  Settings,
  Shapes,
  Table2,
  ShieldCheck,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Workflow,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon?: LucideIcon;

  keywords?: string[];
}

/** A sidebar entry: a page, or a folder of pages that expands in place. */
export interface NavEntry extends NavItem {
  icon: LucideIcon;
  children?: NavItem[];
}

export interface NavGroup {
  label: string;
  items: NavEntry[];

  comingSoon?: boolean;

  collapsible?: boolean;
}

const folder = (title: string, icon: LucideIcon, children: NavItem[]): NavEntry => ({ title, icon, href: children[0].href, children });

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Read",
    items: [
      { title: "Today", href: "/dashboard", icon: Newspaper, keywords: ["home", "dashboard", "overview", "kpi"] },
      { title: "The week", href: "/weekly-report", icon: CalendarDays, keywords: ["weekly report", "kpi", "spreadsheet", "excel", "export"] },
      { title: "Outlook", href: "/forecasting", icon: LineChart, keywords: ["forecasts", "forecasting", "predict", "timesfm", "revenue"] },
    ],
  },
  {
    label: "Act",
    items: [
      { title: "Needs you", href: "/my-work", icon: Inbox, keywords: ["my work", "inbox", "tasks", "alerts", "attention", "to do", "queue"] },
      { title: "Reconciliation", href: "/reconciliation", icon: Scale, keywords: ["conflicts", "exceptions", "overrides", "decisions"] },
      { title: "Ask Goldy’s", href: "/ask-goldys", icon: MessagesSquare, keywords: ["ask", "chat", "investigations", "question"] },
    ],
  },
  {
    label: "Desks",
    items: [
      folder("Sales", TrendingUp, [
        { title: "Overview", href: "/sales", keywords: ["sales", "revenue", "takings"] },
        { title: "Sales detail", href: "/sales-detail", keywords: ["transactions", "payments", "voids", "deleted orders", "sale items", "line items", "tenders"] },
      ]),
      folder("Floor", UtensilsCrossed, [
        { title: "Reservations", href: "/reservations", keywords: ["covers", "bookings", "opentable", "venue"] },
        { title: "Reviews", href: "/reviews", keywords: ["reputation", "sentiment", "ratings", "feedback", "opentable", "google"] },
      ]),
      folder("Kitchen", ChefHat, [
        { title: "Overview", href: "/kitchen", keywords: ["kitchen", "kitchen costs", "food cost", "suppliers"] },
        { title: "Stock cover", href: "/stock-cover", keywords: ["stock forecast", "shortfall", "run out", "reorder", "kegs", "top items", "inventory"] },
        { title: "Stocktakes", href: "/stocktakes", keywords: ["stock count", "stock on hand", "inventory", "count", "variance"] },
        { title: "Wastage", href: "/wastage", keywords: ["waste", "spoilage", "thrown out", "reasons", "cost of waste"] },
        { title: "Invoices", href: "/invoices", keywords: ["supplier invoices", "pdf", "purchases", "documents"] },
        { title: "Products", href: "/products", keywords: ["catalogue", "categories", "classification", "menu"] },
        { title: "Recipes", href: "/recipes", keywords: ["costing", "recipe evidence"] },
      ]),
      { title: "Labour", href: "/staff", icon: Users, keywords: ["staff", "roster", "wages", "tanda", "hours"] },
    ],
  },
  {
    label: "Back office",
    collapsible: true,
    items: [
      { title: "Data health", href: "/data-health", icon: Activity, keywords: ["connectors", "sync", "ingestion", "sources"] },
      { title: "Resolution rules", href: "/resolution-rules", icon: ShieldCheck, keywords: ["source priority"] },
      { title: "Data explorer", href: "/data", icon: Database, keywords: ["tables", "raw"] },
      { title: "Logs", href: "/logs", icon: ScrollText, keywords: ["audit", "errors"] },
      { title: "Custom dashboards", href: "/dashboards", icon: LayoutGrid, keywords: ["widgets", "reports"] },
      { title: "Conversations", href: "/conversations", icon: MessagesSquare, keywords: ["chat history", "ask", "chat", "threads"] },
      { title: "Flow lab", href: "/flow-lab", icon: Workflow, keywords: ["diagrams", "automations", "lineage", "dependencies", "react flow", "workflow"] },
      { title: "Entity map", href: "/entity-map", icon: Network, keywords: ["entities", "relationships", "domain model", "erd", "schema", "3d", "graph"] },
    ],
  },
  {
    label: "Style guide",
    items: [
      { title: "Components", href: "/design", icon: Shapes, keywords: ["design system", "gallery", "style guide"] },
      { title: "Table looks", href: "/design/tables", icon: Table2, keywords: ["table", "prototype"] },
    ],
  },
];

/** Every page in a group, folders flattened, with the folder it sits in. */
export function groupPages(group: NavGroup): { item: NavItem; folder: NavEntry | null }[] {
  return group.items.flatMap((entry): { item: NavItem; folder: NavEntry | null }[] =>
    entry.children ? entry.children.map((item) => ({ item, folder: entry })) : [{ item: entry, folder: null }],
  );
}

export const SETTINGS_ITEM: NavEntry = {
  title: "Settings",
  href: "/settings",
  icon: Settings,
  keywords: ["demo mode", "preferences"],
};

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findNav(pathname: string): { group: string | null; item: NavItem } | null {
  for (const group of NAV_GROUPS) {
    const hit = groupPages(group).find(({ item }) => isActive(pathname, item.href));
    if (hit) return { group: hit.folder?.title ?? (group.comingSoon ? null : group.label), item: hit.item };
  }
  if (isActive(pathname, SETTINGS_ITEM.href)) return { group: null, item: SETTINGS_ITEM };
  return null;
}
