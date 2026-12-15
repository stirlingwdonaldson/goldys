"use client";

import { useState } from "react";
import { CalendarDate } from "@internationalized/date";
import {
  RiAddLine,
  RiAlertLine,
  RiBeerLine,
  RiCalendarLine,
  RiDownload2Line,
  RiFileList3Line,
  RiFilter3Line,
  RiHome5Line,
  RiMailLine,
  RiMoneyDollarCircleLine,
  RiRestaurantLine,
  RiSettings3Line,
  RiShoppingBag3Line,
  RiStore2Line,
  RiTeamLine,
} from "@remixicon/react";

import { Accordion, AccordionItem } from "@/components/base/accordion/accordion";
import { Announcement } from "@/components/base/announcement/announcement";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Counter } from "@/components/base/badges/counter";
import { StatusDot } from "@/components/base/badges/status-dot";
import { Breadcrumb, BreadcrumbItem } from "@/components/base/breadcrumb/breadcrumb";
import { Button } from "@/components/base/buttons/button";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/buttons/button-group";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { CheckboxCard } from "@/components/base/checkbox/checkbox-card";
import { DateRangePicker } from "@/components/base/date-picker/date-range-picker";
import { Drawer, DrawerBody, DrawerFooter, DrawerHeader, DrawerTrigger } from "@/components/base/drawer/drawer";
import { Input } from "@/components/base/input/input";
import { Kbd } from "@/components/base/kbd/kbd";
import { Meter } from "@/components/base/meter/meter";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalTrigger } from "@/components/base/modal/modal";
import { Notification } from "@/components/base/notification/notification";
import { NumberField } from "@/components/base/number-field/number-field";
import { Pagination } from "@/components/base/pagination/pagination";
import { Popover, PopoverHeader, PopoverTrigger } from "@/components/base/popover/popover";
import { ProgressBar, ProgressCircle } from "@/components/base/progress/progress";
import { Radio, RadioGroup } from "@/components/base/radio/radio";
import { RadioCard } from "@/components/base/radio/radio-card";
import { SearchField } from "@/components/base/search-field/search-field";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { Skeleton, SkeletonText } from "@/components/base/skeleton/skeleton";
import { Slider } from "@/components/base/slider/slider";
import { Spinner } from "@/components/base/spinner/spinner";
import { Switch } from "@/components/base/switch/switch";
import { SwitchCard } from "@/components/base/switch/switch-card";
import { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from "@/components/base/table/table";
import { Tab, TabList, TabPanel, Tabs } from "@/components/base/tabs/tabs";
import { PillTab, PillTabList } from "@/components/base/tabs/pill-tab";
import { Tag, TagGroup } from "@/components/base/tag-group/tag-group";
import { Toaster, toast } from "@/components/base/toast/toast";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { OrdersChartCard } from "@/components/application/dashboard/orders-chart-card";
import { RevenueChartCard } from "@/components/application/dashboard/revenue-chart-card";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { NotificationCenter, type NotificationCenterItem } from "@/components/application/notification-center/notification-center";

import {
  BigFigure,
  Gauge,
  HatchColumns,
  ORANGE,
  Panel,
  Section,
  SplitBar,
  TEAL,
  TickBar,
  VarianceRow,
  WeekStrip,
} from "@/components/goldys/editorial";

/* All figures below are illustrative sample values for the design lab. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const NET_SALES = [148, 139, 162, 171, 158, 166, 181, 176, 169, 188, 194, 221].map((v, i) => ({
  label: MONTHS[i],
  current: v * 1000,
  previous: Math.round(v * 1000 * (0.86 + (i % 4) * 0.03)),
}));
const COVERS = [3120, 2980, 3410, 3560, 3300, 3290, 3720, 3650, 3480, 3880, 3940, 4410].map((v, i) => ({
  label: MONTHS[i],
  current: v,
  previous: Math.round(v * 0.9),
}));

const STATS: Stat[] = [
  { icon: RiMoneyDollarCircleLine, label: "Net sales", value: "$48,214", delta: "+6.2%", deltaColor: "lime", tone: "orange", caption: "vs last week" },
  { icon: RiRestaurantLine, label: "Covers", value: "1,036", delta: "+3.1%", deltaColor: "lime", tone: "emerald", caption: "vs last week" },
  { icon: RiTeamLine, label: "Wages % of sales", value: "29.4%", delta: "+1.8 pts", deltaColor: "rose", tone: "orange", trend: "up", caption: "vs last week" },
  { icon: RiShoppingBag3Line, label: "Purchases", value: "$12,980", delta: "−4.0%", deltaColor: "lime", tone: "emerald", trend: "down", caption: "vs last week" },
];

const SPARK_STATS: Stat[] = [
  { icon: RiMoneyDollarCircleLine, label: "Avg spend / cover", value: "$46.54", delta: "+2.4%", deltaColor: "lime", series: [41, 43, 42, 44, 45, 44, 46, 46.5], seriesLabels: ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"] },
  { icon: RiBeerLine, label: "Tap litres poured", value: "2,184", delta: "+8.0%", deltaColor: "lime", series: [1700, 1820, 1760, 1900, 2010, 1950, 2100, 2184] },
  { icon: RiAlertLine, label: "Wastage", value: "$612", delta: "+11%", deltaColor: "rose", series: [420, 380, 510, 470, 530, 560, 590, 612] },
  { icon: RiFileList3Line, label: "Invoices matched", value: "94%", delta: "+3 pts", deltaColor: "lime", series: [78, 81, 85, 84, 88, 90, 91, 94] },
];

const SELLERS = [
  { label: "Schooner Pale", value: 412 },
  { label: "Parma", value: 318 },
  { label: "House red", value: 247 },
  { label: "Fish & chips", value: 233 },
  { label: "Margarita", value: null },
  { label: "Wings", value: 171 },
];

const ROWS = [
  { id: 1, item: "Schooner Pale Ale", category: "Tap beer", qty: 412, sales: 4532, gp: 71.2, status: "resolved" as const },
  { id: 2, item: "Chicken parma", category: "Kitchen", qty: 318, sales: 9222, gp: 64.8, status: "resolved" as const },
  { id: 3, item: "House shiraz (glass)", category: "Wine", qty: 247, sales: 3211, gp: 74.5, status: "partial" as const },
  { id: 4, item: "Fish & chips", category: "Kitchen", qty: 233, sales: 6058, gp: null, status: "missing" as const },
  { id: 5, item: "Spicy margarita", category: "Cocktails", qty: null, sales: null, gp: null, status: "missing" as const },
];

const NOTIFICATIONS: NotificationCenterItem[] = [
  { id: "n1", category: "system", group: "Today", title: "Lightspeed sync finished", description: "Sales for Mon 14 Dec resolved across all three terminals.", timestamp: "7:42 am", unread: true, status: "success" },
  { id: "n2", category: "system", group: "Today", title: "Tanda timesheets incomplete", description: "Two shifts on Sun 13 Dec have no clock-out yet.", timestamp: "7:40 am", unread: true, status: "error", actions: [{ id: "open", label: "Review shifts" }] },
  { id: "n3", category: "mentions", group: "Yesterday", title: "Sam asked about wastage", description: "Why is the 'no reason recorded' share up this week?", timestamp: "4:15 pm", avatar: { initials: "SM", color: "lime" } },
  { id: "n4", category: "activity", group: "Yesterday", title: "Weekly report exported", description: "Week ending 13 Dec, PDF, sent to the owners list.", timestamp: "9:00 am", status: "information" },
];

const WEEK = [
  { day: "Mon", date: 7, state: "resolved" as const },
  { day: "Tue", date: 8, state: "resolved" as const },
  { day: "Wed", date: 9, state: "resolved" as const },
  { day: "Thu", date: 10, state: "resolved" as const },
  { day: "Fri", date: 11, state: "partial" as const },
  { day: "Sat", date: 12, state: "resolved" as const },
  { day: "Sun", date: 13, state: "missing" as const },
];

function money(v: number | null) {
  return v == null ? "—" : v.toLocaleString("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });
}

function statusChip(status: "resolved" | "partial" | "missing") {
  if (status === "resolved") return <Chip color="lime" variant="subtle">Resolved</Chip>;
  if (status === "partial") return <Chip color="orange" variant="subtle">Partial</Chip>;
  return <Chip color="soft" variant="subtle">Missing</Chip>;
}

function Swatch({ name, hex }: { name: string; hex: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="size-10 rounded-2xl ring-1 ring-black/5" style={{ background: hex }} />
      <div>
        <p className="text-sm text-text-primary">{name}</p>
        <p className="font-mono text-xs text-text-secondary">{hex}</p>
      </div>
    </div>
  );
}

export function Gallery() {
  const [page, setPage] = useState(2);
  const [pill, setPill] = useState("week");
  const [range, setRange] = useState("week");

  return (
    <main className="mx-auto max-w-[1280px] px-10 pb-24 pt-12">
      <Toaster />

      {/* Masthead */}
      <header className="grid grid-cols-12 items-end gap-8">
        <div className="col-span-8">
          <p className="text-xs uppercase tracking-[0.2em] text-text-secondary">Goldy&apos;s · Design lab · BoardUI</p>
          <h1 className="mt-4 text-7xl font-extralight leading-[0.95] tracking-tight text-text-primary">
            The kit, in the
            <br />
            warm editorial voice.
          </h1>
        </div>
        <Panel dark className="col-span-4" label="Skin" aside={<StatusDot color="green" />}>
          <p className="text-sm leading-relaxed text-[#dcd6cd]">
            BoardUI components re-tinted through two ramps: stone neutrals and an orange accent. Composites in the
            Goldy&apos;s voice sit alongside.
          </p>
          <div className="mt-4 flex gap-2">
            <span className="size-6 rounded-full" style={{ background: ORANGE }} />
            <span className="size-6 rounded-full" style={{ background: TEAL }} />
            <span className="size-6 rounded-full bg-[#f3f1ed]" />
            <span className="size-6 rounded-full bg-[#7a7268]" />
          </div>
        </Panel>
      </header>

      {/* 01 Goldy's composites */}
      <Section index="01" title="Editorial pieces" kicker="Goldy's own components in the B style. Missing values stay visible as dashes and hatching.">
        <div className="grid grid-cols-12 gap-5">
          <Panel className="col-span-4 text-text-primary" label="Net sales · week">
            <BigFigure value={48214.6} unit="$" caption="Week ending Sun 13 Dec" />
            <div className="mt-6">
              <TickBar done={6} total={7} />
              <p className="mt-2 text-xs text-text-secondary">6 of 7 days resolved</p>
            </div>
          </Panel>
          <Panel className="col-span-5" label="Top sellers" aside={<Chip color="soft" variant="subtle">units</Chip>}>
            <HatchColumns items={SELLERS} />
          </Panel>
          <Panel className="col-span-3" label="Ingestion">
            <Gauge value={86} label="Completeness this week" />
            <div className="mt-4">
              <Gauge value={null} label="Supplier invoices (no feed)" />
            </div>
          </Panel>
          <Panel className="col-span-7" label="The week" aside={<span className="text-xs text-text-secondary">Dec 7 to 13</span>}>
            <WeekStrip days={WEEK} />
          </Panel>
          <Panel className="col-span-5" dark label="People & wages">
            <BigFigure value={null} caption="Wages % (Sunday timesheets incomplete)" />
            <div className="mt-6 text-[#dcd6cd]">
              <SplitBar
                parts={[
                  { label: "FOH", value: 58, color: ORANGE },
                  { label: "BOH", value: 42, color: TEAL },
                ]}
              />
            </div>
          </Panel>
          <Panel className="col-span-12" label="To decide">
            <ol>
              <VarianceRow n={1} label="Parma GP below target" detail="Chicken up 12% at Bidfood since November" delta={-4.2} />
              <VarianceRow n={2} label="Tap beer yield" detail="Pale ale keg variance, last 4 weeks" delta={2.6} />
              <VarianceRow n={3} label="Sunday labour" detail="Two shifts without clock-out" delta={null} />
            </ol>
          </Panel>
        </div>
      </Section>

      {/* 02 Metrics */}
      <Section index="02" title="Metrics & charts" kicker="BoardUI stat cards and chart cards, fed Goldy's figures.">
        <StatCards variant="footer" stats={STATS} />
        <div className="mt-5">
          <StatCards variant="sparkline" stats={SPARK_STATS} />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-5">
          <RevenueChartCard data={NET_SALES} title="Net sales" />
          <OrdersChartCard data={COVERS} title="Covers" />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-5">
          <Panel label="Meters">
            <div className="flex flex-col gap-5">
              <Meter label="Wages budget used" value={72} valueLabel="$14.1k of $19.6k" />
              <Meter label="Cellar capacity" value={91} tone="warning" />
              <Meter label="Reviews answered" value={64} variant="dashes" />
            </div>
          </Panel>
          <Panel label="Progress">
            <div className="flex flex-col gap-5">
              <ProgressBar label="Importing Cooking the Books" value={64} />
              <ProgressBar label="Rebuilding projections" isIndeterminate />
              <div className="flex items-center gap-4">
                <ProgressCircle value={64} aria-label="Import" />
                <ProgressCircle size="lg" isIndeterminate aria-label="Rebuilding" />
                <Spinner size="md" />
              </div>
            </div>
          </Panel>
          <Panel label="Loading states">
            <div className="flex items-center gap-3">
              <Skeleton shape="circle" className="size-10" />
              <div className="flex-1">
                <SkeletonText lines={2} />
              </div>
            </div>
            <Skeleton className="mt-5 h-24 w-full rounded-2xl" />
          </Panel>
        </div>
      </Section>

      {/* 03 Actions */}
      <Section index="03" title="Actions" kicker="Primary is the one orange action on a screen.">
        <div className="grid grid-cols-2 gap-5">
          <Panel label="Buttons">
            <div className="flex flex-wrap items-center gap-3">
              <Button leadingIcon={RiDownload2Line}>Export weekly report</Button>
              <Button variant="secondary" leadingIcon={RiFilter3Line}>Filters</Button>
              <Button variant="ghost">Cancel</Button>
              <Button variant="danger">Discard draft</Button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button size="small" leadingIcon={RiAddLine}>Add note</Button>
              <Button size="small" variant="secondary">Small</Button>
              <Button size="xs" variant="secondary">Extra small</Button>
              <Button disabled>Disabled</Button>
              <IconButton icon={RiSettings3Line} aria-label="Settings" />
              <IconButton icon={RiMailLine} aria-label="Email" variant="ghost" />
            </div>
          </Panel>
          <Panel label="Groups, keys & hints">
            <ButtonGroup>
              <ButtonGroupItem selected>Day</ButtonGroupItem>
              <ButtonGroupItem>Week</ButtonGroupItem>
              <ButtonGroupItem>Month</ButtonGroupItem>
              <ButtonGroupItem leadingIcon={RiCalendarLine}>Custom</ButtonGroupItem>
            </ButtonGroup>
            <div className="mt-5 flex items-center gap-4 text-sm text-text-secondary">
              <span>
                Ask Goldy&apos;s <Kbd>⌘</Kbd> <Kbd>K</Kbd>
              </span>
              <TooltipTrigger>
                <Button variant="secondary" size="small">Hover me</Button>
                <Tooltip>Net of discounts and refunds</Tooltip>
              </TooltipTrigger>
              <Button
                variant="secondary"
                size="small"
                onClick={() => toast("Report exported", { description: "Week ending 13 Dec, PDF", status: "success" })}
              >
                Show toast
              </Button>
            </div>
          </Panel>
        </div>
      </Section>

      {/* 04 Labels */}
      <Section index="04" title="Labels & people">
        <div className="grid grid-cols-3 gap-5">
          <Panel label="Chips">
            <div className="flex flex-wrap gap-2">
              <Chip color="orange">Needs review</Chip>
              <Chip color="lime">Resolved</Chip>
              <Chip color="cyan">Forecast</Chip>
              <Chip color="rose">Over budget</Chip>
              <Chip color="neutral">Draft</Chip>
              <Chip color="soft" variant="subtle">Missing</Chip>
              <Chip color="orange" variant="subtle">Partial</Chip>
              <Chip color="neutral" variant="caption">FOH</Chip>
            </div>
            <div className="mt-4 flex items-center gap-4 text-sm text-text-secondary">
              <span className="flex items-center gap-2"><StatusDot color="green" /> Live</span>
              <span className="flex items-center gap-2"><StatusDot color="yellow" /> Stale</span>
              <span className="flex items-center gap-2"><StatusDot color="indigo" /> Queued</span>
              <span className="flex items-center gap-2">Inbox <Counter color="primary">4</Counter></span>
            </div>
          </Panel>
          <Panel label="Team">
            <div className="flex flex-col gap-3">
              {[
                { i: "JD", n: "Jess D.", r: "Owner", c: "lime" as const },
                { i: "SM", n: "Sam M.", r: "Venue manager", c: "pink" as const },
                { i: "AK", n: "Alex K.", r: "Head chef", c: "blue" as const },
              ].map((p) => (
                <div key={p.i} className="flex items-center gap-3">
                  <Avatar initials={p.i} color={p.c} size="md" />
                  <div className="flex-1">
                    <p className="text-sm text-text-primary">{p.n}</p>
                    <p className="text-xs text-text-secondary">{p.r}</p>
                  </div>
                  <Chip color="soft" variant="subtle">{p.r === "Owner" ? "All" : "Venue"}</Chip>
                </div>
              ))}
            </div>
          </Panel>
          <Panel label="Tags">
            <TagGroup label="Departments" selectionMode="multiple" defaultSelectedKeys={["bar", "kitchen"]}>
              <Tag id="bar">Bar</Tag>
              <Tag id="kitchen">Kitchen</Tag>
              <Tag id="bistro">Bistro</Tag>
              <Tag id="bottleshop">Bottle shop</Tag>
              <Tag id="functions">Functions</Tag>
            </TagGroup>
          </Panel>
        </div>
      </Section>

      {/* 05 Inputs */}
      <Section index="05" title="Inputs & filters" kicker="Report filters, settings and forms.">
        <div className="grid grid-cols-3 gap-5">
          <Panel label="Fields">
            <div className="flex flex-col gap-4">
              <SearchField aria-label="Search items" placeholder="Search items, suppliers…" />
              <Input label="Report title" placeholder="Weekly owners report" hint="Shown on the PDF cover." />
              <NumberField label="Covers target" defaultValue={180} minValue={0} />
              <NumberField label="Wage budget" defaultValue={19600} formatOptions={{ style: "currency", currency: "AUD", maximumFractionDigits: 0 }} />
            </div>
          </Panel>
          <Panel label="Filters">
            <div className="flex flex-col gap-4">
              <SegmentedControl selectedKeys={[range]} onSelectionChange={(k) => { const v = [...k][0]; if (v) setRange(String(v)); }} aria-label="Range">
                <SegmentedControlItem id="day">Day</SegmentedControlItem>
                <SegmentedControlItem id="week">Week</SegmentedControlItem>
                <SegmentedControlItem id="month">Month</SegmentedControlItem>
              </SegmentedControl>
              <Select label="Department" defaultSelectedKey="all" className="w-full">
                <SelectItem id="all">All departments</SelectItem>
                <SelectItem id="bar">Bar</SelectItem>
                <SelectItem id="kitchen">Kitchen</SelectItem>
                <SelectItem id="bottleshop">Bottle shop</SelectItem>
              </Select>
              <DateRangePicker
                aria-label="Report range"
                defaultValue={{ start: new CalendarDate(2026, 12, 7), end: new CalendarDate(2026, 12, 13) }}
              />
              <Slider label="Variance threshold" defaultValue={5} minValue={0} maxValue={20} />
            </div>
          </Panel>
          <Panel label="Choices">
            <div className="flex flex-col gap-3">
              <Checkbox defaultSelected>Include GST</Checkbox>
              <Checkbox>Show last year</Checkbox>
              <RadioGroup aria-label="Compare to" defaultValue="lw">
                <Radio value="lw">Last week</Radio>
                <Radio value="ly">Same week last year</Radio>
              </RadioGroup>
              <div className="flex items-center gap-3 text-sm text-text-primary">
                <Switch defaultSelected aria-label="Auto-send report" /> Auto-send Monday 8 am
              </div>
            </div>
          </Panel>
          <div className="col-span-3 grid grid-cols-3 gap-5">
            <CheckboxCard title="Owners pack" description="Sales, wages, purchases and GP in one PDF." defaultSelected />
            <RadioGroup aria-label="Delivery" defaultValue="email" className="contents">
              <RadioCard value="email" title="Email" description="Sent to the owners list every Monday." />
              <RadioCard value="portal" title="Portal only" description="Kept in Goldy's, no email." />
            </RadioGroup>
          </div>
          <div className="col-span-3">
            <SwitchCard icon={RiMailLine} title="Alert me when a source goes stale" description="If Lightspeed or Tanda hasn't synced for 6 hours." defaultSelected />
          </div>
        </div>
      </Section>

      {/* 06 Navigation */}
      <Section index="06" title="Navigation">
        <div className="grid grid-cols-2 gap-5">
          <Panel label="Tabs">
            <Tabs defaultSelectedKey="sales">
              <TabList aria-label="Report">
                <Tab id="sales" icon={RiStore2Line}>Sales</Tab>
                <Tab id="labour" icon={RiTeamLine} count={2}>Labour</Tab>
                <Tab id="purchases" icon={RiShoppingBag3Line}>Purchases</Tab>
              </TabList>
              <TabPanel id="sales" className="pt-4 text-sm text-text-secondary">Sales by day and department.</TabPanel>
              <TabPanel id="labour" className="pt-4 text-sm text-text-secondary">Two timesheets need attention.</TabPanel>
              <TabPanel id="purchases" className="pt-4 text-sm text-text-secondary">Invoices by supplier.</TabPanel>
            </Tabs>
            <div className="mt-6">
              <PillTabList>
                {["day", "week", "month"].map((k) => (
                  <PillTab key={k} variant="gray" isSelected={pill === k} onSelect={() => setPill(k)}>
                    {k[0].toUpperCase() + k.slice(1)}
                  </PillTab>
                ))}
              </PillTabList>
            </div>
          </Panel>
          <Panel label="Breadcrumb & pages">
            <Breadcrumb>
              <BreadcrumbItem icon={RiHome5Line} href="#">Home</BreadcrumbItem>
              <BreadcrumbItem href="#">Reports</BreadcrumbItem>
              <BreadcrumbItem current>Week ending 13 Dec</BreadcrumbItem>
            </Breadcrumb>
            <div className="mt-6">
              <Pagination page={page} totalPages={12} onChange={setPage} />
            </div>
          </Panel>
        </div>
      </Section>

      {/* 07 Table */}
      <Section index="07" title="Tables" kicker="Missing figures show a dash and a Missing chip, never zero.">
        <Panel>
          <Table aria-label="Top items this week" size="sm">
            <TableHeader>
              <TableColumn isRowHeader>Item</TableColumn>
              <TableColumn>Category</TableColumn>
              <TableColumn>Units</TableColumn>
              <TableColumn>Net sales</TableColumn>
              <TableColumn>GP %</TableColumn>
              <TableColumn>Status</TableColumn>
            </TableHeader>
            <TableBody items={ROWS}>
              {(r) => (
                <TableRow id={r.id}>
                  <TableCell>{r.item}</TableCell>
                  <TableCell>{r.category}</TableCell>
                  <TableCell className="tabular-nums">{r.qty ?? "—"}</TableCell>
                  <TableCell className="tabular-nums">{money(r.sales)}</TableCell>
                  <TableCell className="tabular-nums">{r.gp == null ? "—" : `${r.gp}%`}</TableCell>
                  <TableCell>{statusChip(r.status)}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Panel>
      </Section>

      {/* 08 Feedback */}
      <Section index="08" title="Notices & feedback">
        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-7 flex flex-col gap-4">
            <Notification title="Lightspeed synced" description="Sales for Mon 14 Dec are resolved." status="success" timestamp="7:42 am" dismissible={false} />
            <Notification
              title="Timesheets incomplete"
              description="Two Sunday shifts have no clock-out, so wages % is missing."
              status="error"
              actions={[{ label: "Review shifts" }]}
              dismissible={false}
            />
            <Announcement title="New: weekly owners pack" description="Sales, wages, purchases and GP in one PDF." actionLabel="Preview" dismissible={false} />
            <Panel label="FAQ">
              <Accordion variant="divided" defaultExpandedKeys={["missing"]}>
                <AccordionItem id="missing" title="Why is a figure missing?">
                  A source hasn&apos;t delivered that day, or the data failed reconciliation. We never fill it with zero.
                </AccordionItem>
                <AccordionItem id="gp" title="How is GP calculated?">Net sales less cost of goods, from matched invoices.</AccordionItem>
                <AccordionItem id="week" title="When does the week close?">Sunday at midnight, venue time.</AccordionItem>
              </Accordion>
            </Panel>
          </div>
          <div className="col-span-5">
            <NotificationCenter notifications={NOTIFICATIONS} title="Activity" />
          </div>
        </div>
      </Section>

      {/* 09 Overlays */}
      <Section index="09" title="Overlays">
        <Panel>
          <div className="flex flex-wrap gap-3">
            <ModalTrigger>
              <Button>Open modal</Button>
              <Modal>
                {({ close }) => (
                  <>
                    <ModalHeader title="Send weekly report" description="Week ending Sun 13 Dec" />
                    <ModalBody>
                      <p className="text-sm text-text-secondary">The owners list (3 people) will get the PDF by email.</p>
                    </ModalBody>
                    <ModalFooter>
                      <Button variant="secondary" onClick={close}>Cancel</Button>
                      <Button onClick={close}>Send</Button>
                    </ModalFooter>
                  </>
                )}
              </Modal>
            </ModalTrigger>
            <DrawerTrigger>
              <Button variant="secondary" leadingIcon={RiFilter3Line}>Open drawer</Button>
              <Drawer placement="end">
                {({ close }) => (
                  <>
                    <DrawerHeader title="Filters" />
                    <DrawerBody>
                      <div className="flex flex-col gap-3">
                        <Checkbox defaultSelected>Bar</Checkbox>
                        <Checkbox defaultSelected>Kitchen</Checkbox>
                        <Checkbox>Bottle shop</Checkbox>
                      </div>
                    </DrawerBody>
                    <DrawerFooter>
                      <Button onClick={close}>Apply</Button>
                    </DrawerFooter>
                  </>
                )}
              </Drawer>
            </DrawerTrigger>
            <PopoverTrigger>
              <Button variant="secondary">Open popover</Button>
              <Popover showArrow>
                <PopoverHeader title="Net sales" description="Gross less discounts, refunds and GST." />
              </Popover>
            </PopoverTrigger>
          </div>
        </Panel>
      </Section>

      {/* 10 Tokens */}
      <Section index="10" title="Palette">
        <Panel>
          <div className="grid grid-cols-4 gap-6">
            <Swatch name="Ink" hex="#26231f" />
            <Swatch name="Stone" hex="#f3f1ed" />
            <Swatch name="Muted" hex="#7a7268" />
            <Swatch name="Line" hex="#dcd6cd" />
            <Swatch name="Orange (accent)" hex="#f07a3a" />
            <Swatch name="Orange soft" hex="#fde8d7" />
            <Swatch name="Teal (second series)" hex="#12b3ad" />
            <Swatch name="Card" hex="#ffffff" />
          </div>
        </Panel>
      </Section>
    </main>
  );
}
