import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BookOpen,
  Boxes,
  CalendarDays,
  ChefHat,
  ClipboardList,
  Database,
  Home,
  Inbox,
  LayoutGrid,
  LineChart,
  MessagesSquare,
  Network,
  Package,
  ReceiptText,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  TrendingUp,
  Users,
  Workflow,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;

  keywords?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];

  comingSoon?: boolean;

  collapsible?: boolean;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    // Unlabelled: the three places people start from.
    label: "",
    items: [
      { title: "Home", href: "/dashboard", icon: Home, keywords: ["dashboard", "overview", "kpi", "today"] },
      { title: "My work", href: "/my-work", icon: Inbox, keywords: ["inbox", "tasks", "alerts", "attention", "to do", "queue"] },
      { title: "Ask Goldy’s", href: "/ask-goldys", icon: MessagesSquare, keywords: ["ask", "chat", "investigations", "question"] },
    ],
  },
  {
    label: "Reports",
    items: [
      { title: "Weekly report", href: "/weekly-report", icon: CalendarDays, keywords: ["weekly", "kpi", "spreadsheet", "excel", "export"] },
      { title: "Sales", href: "/sales", icon: TrendingUp, keywords: ["revenue", "takings"] },
      { title: "Transactions", href: "/sales-detail", icon: ReceiptText, keywords: ["sales detail", "payments", "voids", "deleted orders", "sale items", "line items", "tenders"] },
      { title: "Forecasts", href: "/forecasting", icon: LineChart, keywords: ["forecasting", "predict", "timesfm", "revenue", "forecast"] },
      { title: "Custom dashboards", href: "/dashboards", icon: LayoutGrid, keywords: ["widgets", "reports"] },
    ],
  },
  {
    label: "Guests",
    items: [
      { title: "Reservations", href: "/reservations", icon: CalendarDays, keywords: ["covers", "bookings", "opentable", "venue"] },
      { title: "Reviews", href: "/reviews", icon: Star, keywords: ["reputation", "sentiment", "ratings", "feedback", "opentable", "google"] },
    ],
  },
  {
    label: "Kitchen and stock",
    items: [
      { title: "Kitchen costs", href: "/kitchen", icon: ChefHat, keywords: ["kitchen", "food cost", "stock", "invoices", "suppliers"] },
      { title: "Wastage", href: "/wastage", icon: Trash2, keywords: ["waste", "spoilage", "thrown out", "reasons", "cost of waste"] },
      { title: "Stock cover", href: "/stock-cover", icon: Boxes, keywords: ["stock forecast", "shortfall", "run out", "reorder", "kegs", "top items", "inventory"] },
      { title: "Stocktakes", href: "/stocktakes", icon: ClipboardList, keywords: ["stock count", "stock on hand", "inventory", "count", "variance"] },
      { title: "Invoices", href: "/invoices", icon: ReceiptText, keywords: ["supplier invoices", "pdf", "purchases", "documents"] },
      { title: "Products", href: "/products", icon: Package, keywords: ["catalogue", "categories", "classification", "menu"] },
      { title: "Recipes", href: "/recipes", icon: BookOpen, keywords: ["costing", "recipe evidence"] },
    ],
  },
  {
    label: "Team",
    items: [{ title: "Staff and labour", href: "/staff", icon: Users, keywords: ["staff & labour", "roster", "wages", "tanda"] }],
  },
  {
    label: "Data quality",
    items: [
      { title: "Reconciliation", href: "/reconciliation", icon: Scale, keywords: ["conflicts", "exceptions", "overrides", "decisions"] },
      { title: "Data health", href: "/data-health", icon: Activity, keywords: ["connectors", "sync", "ingestion", "sources"] },
      { title: "Resolution rules", href: "/resolution-rules", icon: ShieldCheck, keywords: ["source priority"] },
    ],
  },
  {
    label: "Tools",
    collapsible: true,
    items: [
      { title: "Data explorer", href: "/data", icon: Database, keywords: ["tables", "raw"] },
      { title: "Logs", href: "/logs", icon: ScrollText, keywords: ["audit", "errors"] },
      { title: "Flow lab", href: "/flow-lab", icon: Workflow, keywords: ["diagrams", "automations", "lineage", "dependencies", "react flow", "workflow"] },
      { title: "Entity map", href: "/entity-map", icon: Network, keywords: ["entities", "relationships", "domain model", "erd", "schema", "3d", "graph"] },
    ],
  },
];

/** Pages reached from inside another page rather than the sidebar; still in search. */
export const SECONDARY_ITEMS: { parent: string; item: NavItem }[] = [
  { parent: "/ask-goldys", item: { title: "Chat history", href: "/conversations", icon: MessagesSquare, keywords: ["conversations", "ask", "chat", "threads"] } },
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

export function findNav(pathname: string): { group: string | null; item: NavItem } | null {
  for (const group of NAV_GROUPS) {
    const item = group.items.find((i) => isActive(pathname, i.href));
    if (item) return { group: group.comingSoon || !group.label ? null : group.label, item };
  }
  const secondary = SECONDARY_ITEMS.find((s) => isActive(pathname, s.item.href));
  if (secondary) return { group: findNav(secondary.parent)?.item.title ?? null, item: secondary.item };
  if (isActive(pathname, SETTINGS_ITEM.href)) return { group: null, item: SETTINGS_ITEM };
  return null;
}
