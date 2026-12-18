import {
  RiCalendarScheduleLine,
  RiDatabase2Line,
  RiHome5Line,
  RiLayoutMasonryLine,
  RiMoneyDollarBoxLine,
  RiQuestionAnswerLine,
  RiRestaurantLine,
  RiSettings3Line,
  RiStackLine,
  RiTeamLine,
  RiTimeLine,
  RiUserHeartLine,
  type RemixiconComponentType,
} from "@remixicon/react";

export interface NavItem {
  label: string;
  href: string;
  icon?: RemixiconComponentType;
}

export const JOBS: NavItem[] = [
  { label: "Home", href: "/", icon: RiHome5Line },
  { label: "Plan", href: "/plan", icon: RiCalendarScheduleLine },
];

export const AREAS: NavItem[] = [
  { label: "Sales & menu", href: "/sales", icon: RiRestaurantLine },
  { label: "Labour", href: "/labour", icon: RiTimeLine },
  { label: "Stock & COGS", href: "/stock", icon: RiStackLine },
  { label: "Cash & takings", href: "/cash", icon: RiMoneyDollarBoxLine },
  { label: "Guests", href: "/guests", icon: RiUserHeartLine },
  { label: "Team", href: "/team", icon: RiTeamLine },
];

export const DATA: NavItem & { children: NavItem[] } = {
  label: "Data",
  href: "/data",
  icon: RiDatabase2Line,
  children: [
    { label: "To review", href: "/data/review" },
    { label: "Sources", href: "/data/sources" },
    { label: "Conflicts and rules", href: "/data/conflicts" },
    { label: "Forecast diagnostics", href: "/data/forecast" },
    { label: "Audit", href: "/data/audit" },
  ],
};

export const SETTINGS: NavItem = { label: "Settings", href: "/settings", icon: RiSettings3Line };

export const COMPONENTS: NavItem = { label: "Components", href: "/components", icon: RiLayoutMasonryLine };

export const ASK_HREF = "/ask";

const ALL: NavItem[] = [...JOBS, ...AREAS, ...DATA.children, DATA, SETTINGS, COMPONENTS, { label: "Ask Goldy's", href: ASK_HREF, icon: RiQuestionAnswerLine }];

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function navItemFor(pathname: string): NavItem | undefined {
  return ALL.filter(item => isActive(pathname, item.href)).sort((a, b) => b.href.length - a.href.length)[0];
}
