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
    label: "Workspace",
    items: [
      { title: "Home", href: "/dashboard", icon: Home, keywords: ["dashboard", "overview", "kpi"] },
      {
        title: "My work",
        href: "/my-work",
        icon: Inbox,
        keywords: ["inbox", "tasks", "alerts", "attention", "to do", "queue"],
      },
      { title: "Reconciliation", href: "/reconciliation", icon: Scale, keywords: ["conflicts", "exceptions", "overrides", "decisions"] },
      { title: "Ask Goldy’s", href: "/ask-goldys", icon: MessagesSquare, keywords: ["ask", "chat", "investigations"] },
      { title: "Conversations", href: "/conversations", icon: MessagesSquare, keywords: ["ask", "chat", "threads"] },
    ],
  },
  {
    label: "Operations",
    items: [
      { title: "Reservations", href: "/reservations", icon: CalendarDays, keywords: ["covers", "bookings", "opentable", "venue"] },
      { title: "Kitchen", href: "/kitchen", icon: ChefHat, keywords: ["food cost", "stock", "invoices", "suppliers"] },
      { title: "Wastage", href: "/wastage", icon: Trash2, keywords: ["waste", "spoilage", "thrown out", "reasons", "cost of waste"] },
      { title: "Stocktakes", href: "/stocktakes", icon: ClipboardList, keywords: ["stock count", "stock on hand", "inventory", "count", "variance"] },
      { title: "Stock cover", href: "/stock-cover", icon: Boxes, keywords: ["stock forecast", "shortfall", "run out", "reorder", "kegs", "top items", "inventory"] },
      { title: "Invoices", href: "/invoices", icon: ReceiptText, keywords: ["supplier invoices", "pdf", "purchases", "documents"] },
      { title: "Products", href: "/products", icon: Package, keywords: ["catalogue", "categories", "classification", "menu"] },
      { title: "Staff & labour", href: "/staff", icon: Users, keywords: ["roster", "wages", "tanda"] },
    ],
  },
  {
    label: "Performance",
    items: [
      { title: "Weekly report", href: "/weekly-report", icon: CalendarDays, keywords: ["weekly", "kpi", "spreadsheet", "excel", "export"] },
      { title: "Sales", href: "/sales", icon: TrendingUp, keywords: ["revenue", "takings"] },
      {
        title: "Sales detail",
        href: "/sales-detail",
        icon: ReceiptText,
        keywords: ["payments", "voids", "deleted orders", "sale items", "line items", "tenders"],
      },
      { title: "Custom dashboards", href: "/dashboards", icon: LayoutGrid, keywords: ["widgets", "reports"] },
      { title: "Reviews", href: "/reviews", icon: Star, keywords: ["reputation", "sentiment", "ratings", "feedback", "opentable", "google"] },
    ],
  },
  {
    label: "Intelligence",
    items: [
      {
        title: "Forecasting",
        href: "/forecasting",
        icon: LineChart,
        keywords: ["predict", "timesfm", "revenue", "forecast"],
      },
      {
        title: "Flow lab",
        href: "/flow-lab",
        icon: Workflow,
        keywords: ["diagrams", "automations", "lineage", "dependencies", "react flow", "workflow"],
      },
      {
        title: "Entity map",
        href: "/entity-map",
        icon: Network,
        keywords: ["entities", "relationships", "domain model", "erd", "schema", "3d", "graph"],
      },
    ],
  },
  {
    label: "Administration",
    collapsible: true,
    items: [
      { title: "Resolution rules", href: "/resolution-rules", icon: ShieldCheck, keywords: ["source priority"] },
      { title: "Data health", href: "/data-health", icon: Activity, keywords: ["connectors", "sync", "ingestion"] },
      { title: "Data explorer", href: "/data", icon: Database, keywords: ["tables", "raw"] },
      { title: "Logs", href: "/logs", icon: ScrollText, keywords: ["audit", "errors"] },
    ],
  },
  {
    label: "Recipe evidence",
    collapsible: true,
    items: [
      { title: "Recipes", href: "/recipes", icon: BookOpen, keywords: ["costing"] },
    ],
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

export function findNav(pathname: string): { group: string | null; item: NavItem } | null {
  for (const group of NAV_GROUPS) {
    const item = group.items.find((i) => isActive(pathname, i.href));
    if (item) return { group: group.comingSoon ? null : group.label, item };
  }
  if (isActive(pathname, SETTINGS_ITEM.href)) return { group: null, item: SETTINGS_ITEM };
  return null;
}
