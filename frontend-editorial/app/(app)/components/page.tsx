"use client";

import { useState } from "react";
import { Bell, ChefHat, Download, Inbox, MoreHorizontal, Plus, Scale, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Specimen, SpecimenGroup, Swatch } from "@/components/style-guide/specimen";
import { Byline, Dek, Headline, Kicker, PullQuote, Rule } from "@/components/editorial/type";
import { Story } from "@/components/editorial/story";
import { FigureRow, FigureStat } from "@/components/editorial/figure";
import { BriefList, MoreLink, RankedBars } from "@/components/editorial/lists";
import { LeadChart } from "@/components/editorial/lead-chart";
import { AskPrompt } from "@/components/editorial/ask-prompt";
import { StatCard, DeltaPill } from "@/components/data-display/stat-card";
import { Sparkline } from "@/components/data-display/sparkline";
import { InformationHint } from "@/components/data-display/information-hint";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { SourceLabel, SourceTile } from "@/components/sources/source-tile";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { InlineError } from "@/components/states/inline-error";
import { LoadingState } from "@/components/states/loading-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import { AwaitingData } from "@/components/states/awaiting-data";
import { OwnerOnlyTile } from "@/components/states/owner-only";
import { DataTable } from "@/components/data-table/data-table";
import { currencyColumn, dateColumn, numberColumn, sourceColumn } from "@/components/data-table/columns";
import { WidgetRenderer } from "@/components/widgets/widget-renderer";
import type { WidgetSpec } from "@/components/widgets/types";
import { useToast } from "@/components/feedback/toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { IconTile } from "@/components/ui/icon-tile";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioCard, RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusDot } from "@/components/ui/status-dot";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { TimeRangeSelector, defaultRange, type DateRange } from "@/components/ui/time-range-selector";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/* Sample data for the specimens. Fixed values so the gallery looks the same in demo and live mode. */
const DAYS = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"];
const SALES = [6100, 6900, 8200, 11800, 15400, 13200, 7100, 6400, null, 8900, 12600, 16100, 12900, 7400];
const LEAD = DAYS.map((date, i) => ({ date, value: SALES[i] }));
const FOOD = [2600, 2900, 3400, 4800, 6100, 5400, 3000, 2700, 3100, 3700, 5200, 6600, 5300, 3100];
const BEV = [3500, 4000, 4800, 7000, 9300, 7800, 4100, 3700, 4200, 5200, 7400, 9500, 7600, 4300];
const series = (key: string, label: string, ys: (number | null)[]) => ({ key, label, points: DAYS.map((x, i) => ({ x, y: ys[i] })) });
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const CHARTS: WidgetSpec[] = [
  { schemaVersion: 2, id: "g-line", type: "chart", kind: "LINE", title: "Line", description: "Food and beverage sales, ex GST", series: [series("food", "Food", FOOD), series("bev", "Beverage", BEV)], yFormat: "currency", stacked: false, horizontal: false },
  { schemaVersion: 2, id: "g-area", type: "chart", kind: "AREA", title: "Stacked area", description: "Sales mix by day", series: [series("food", "Food", FOOD), series("bev", "Beverage", BEV)], yFormat: "currency", stacked: true, horizontal: false },
  { schemaVersion: 2, id: "g-bar", type: "chart", kind: "BAR", title: "Bar", description: "Average sales by weekday", series: [{ key: "avg", label: "Average", points: WEEKDAYS.map((x, i) => ({ x, y: [6800, 6600, 8000, 9400, 13900, 14600, 10100][i] })) }], yFormat: "currency", stacked: false, horizontal: false },
  { schemaVersion: 2, id: "g-hbar", type: "chart", kind: "BAR", title: "Horizontal bar", description: "Wastage by reason", series: [{ key: "w", label: "Recorded value", points: ["Spoiled", "Over-prep", "Dropped", "Returned"].map((x, i) => ({ x, y: [182, 121, 64, 38][i] })) }], yFormat: "currency", stacked: false, horizontal: true },
  { schemaVersion: 2, id: "g-donut", type: "chart", kind: "DONUT", title: "Donut", description: "Payment mix", series: [{ key: "p", label: "Share", points: ["Card", "Cash", "Voucher"].map((x, i) => ({ x, y: [82, 15, 3][i] })) }], yFormat: "percent", stacked: false, horizontal: false },
  { schemaVersion: 2, id: "g-radar", type: "chart", kind: "RADAR", title: "Radar", description: "Review themes, share positive", series: [{ key: "r", label: "Positive", points: ["Food", "Service", "Value", "Ambience", "Drinks"].map((x, i) => ({ x, y: [78, 64, 52, 81, 70][i] })) }], yFormat: "percent", stacked: false, horizontal: false },
];

const WIDGETS: WidgetSpec[] = [
  { schemaVersion: 2, id: "w-stat", type: "stat", title: "Stat widget", value: 97000, format: "currency", hint: "Week to Sunday, ex GST" },
  { schemaVersion: 2, id: "w-ts", type: "time-series", title: "Time-series widget", series: [series("total", "Net sales", SALES)], yFormat: "currency" },
  { schemaVersion: 2, id: "w-bar", type: "bar-chart", title: "Bar-chart widget", series: [series("food", "Food", FOOD), series("bev", "Beverage", BEV)], yFormat: "currency", stacked: true },
  { schemaVersion: 2, id: "w-rank", type: "ranked-list", title: "Ranked-list widget", items: [{ label: "Pint Carlton Draught", primary: "$7,904", secondary: "493 sold" }, { label: "Chicken schnitzel", primary: "$5,592", secondary: "211 sold" }, { label: "Garlic aioli", primary: "$381", secondary: "150 sold", badge: "unresolved" }] },
  { schemaVersion: 2, id: "w-table", type: "table", title: "Table widget", columns: [{ key: "day", label: "Day" }, { key: "sales", label: "Sales", format: "currency" }, { key: "covers", label: "Covers", format: "number" }], rows: [{ day: "Fri", sales: 15400, covers: 182 }, { day: "Sat", sales: 13200, covers: 164 }, { day: "Sun", sales: null, covers: 96 }] },
];

interface Row { date: string; source: string; sales: number | null; covers: number | null }
const ROWS: Row[] = DAYS.slice(0, 10).map((date, i) => ({ date, source: i % 3 === 0 ? "LIGHTSPEED" : i % 3 === 1 ? "CTB" : "OPENTABLE", sales: SALES[i], covers: i === 4 ? null : 80 + i * 9 }));
const COLUMNS = [
  dateColumn<Row>("date"),
  sourceColumn<Row>((r) => r.source, { title: "Source" }),
  currencyColumn<Row>("sales", "Net sales", (r) => r.sales),
  numberColumn<Row>("covers", "Covers", (r) => r.covers),
];

const CONTENTS = [
  ["foundations", "Foundations"],
  ["editorial", "Display type"],
  ["actions", "Actions"],
  ["status", "Status and identity"],
  ["forms", "Forms and filters"],
  ["figures", "Cards and figures"],
  ["lists", "Lists"],
  ["tables", "Tables"],
  ["charts", "Charts"],
  ["states", "States"],
  ["overlays", "Overlays and feedback"],
  ["navigation", "Navigation and structure"],
] as const;

export default function ComponentsPage() {
  const { toast } = useToast();
  const [range, setRange] = useState<DateRange>(() => defaultRange());
  const [date, setDate] = useState("2026-12-07");
  const [view, setView] = useState("week");
  const [focus, setFocus] = useState("business");
  const [mode, setMode] = useState("lightspeed");
  const [incomplete, setIncomplete] = useState(false);

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-10">
        <PageHeader
          title="Components"
          description="Every shared building block in the prototype, live and interactive. Use these before writing new markup."
        />
        <nav aria-label="Gallery contents" className="flex flex-wrap gap-x-5 gap-y-2 border-b pb-4 text-sm">
          {CONTENTS.map(([id, label], i) => (
            <a key={id} href={`#${id}`} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              <span className="mr-1.5 font-serif tabular-nums">{String(i + 1).padStart(2, "0")}</span>
              {label}
            </a>
          ))}
        </nav>

        {/* 1. Foundations */}
        <SpecimenGroup id="foundations" kicker="01" title="Foundations">
          <Specimen name="Surfaces and ink" path="app/globals.css" use="A soft gradient canvas, frosted glass panels (.glass) on top, ink for text.">
            <div className="grid grid-cols-2 gap-4">
              <Swatch name="Canvas" token="--background + gradient" className="bg-gradient-to-br from-status-info-soft via-background to-status-conflict-soft" />
              <Swatch name="Glass" token=".glass (white 55%, blur 24px)" className="glass" />
              <Swatch name="Sidebar" token="--sidebar-background" className="bg-sidebar" />
              <Swatch name="Muted" token="--muted" className="bg-muted" />
              <Swatch name="Ink" token="--foreground" className="bg-foreground" />
              <Swatch name="Hairline" token="--border" className="bg-border" />
              <Swatch name="Gold gradient" token="--brand → --brand-deep (one action per screen)" className="bg-gradient-to-b from-brand to-brand-deep" />
              <Swatch name="Secondary ink" token="--muted-foreground" className="bg-muted-foreground" />
            </div>
          </Specimen>
          <Specimen name="Status colours" path="app/globals.css" use="State only. Conflicts are orange, never gold; failures are red; missing is slate.">
            <div className="grid grid-cols-2 gap-4">
              <Swatch name="Success" token="--status-success" className="bg-status-success" />
              <Swatch name="Success soft" token="--status-success-soft" className="bg-status-success-soft" />
              <Swatch name="Conflict" token="--status-conflict" className="bg-status-conflict" />
              <Swatch name="Conflict soft" token="--status-conflict-soft" className="bg-status-conflict-soft" />
              <Swatch name="Missing" token="--status-missing" className="bg-status-missing" />
              <Swatch name="Missing soft" token="--status-missing-soft" className="bg-status-missing-soft" />
              <Swatch name="Info" token="--status-info" className="bg-status-info" />
              <Swatch name="Failed" token="--destructive" className="bg-destructive" />
            </div>
          </Specimen>
          <Specimen name="Source identity" path="app/globals.css · lib/sources.ts" use="Identity only, never state. Also the fallback chart series.">
            <div className="grid grid-cols-2 gap-4">
              <Swatch name="Lightspeed" token="--source-lightspeed" className="bg-source-lightspeed" />
              <Swatch name="Cooking the Books" token="--source-ctb" className="bg-source-ctb" />
              <Swatch name="OpenTable" token="--source-opentable" className="bg-source-opentable" />
              <Swatch name="Deputy / Tanda" token="--source-deputy" className="bg-source-deputy" />
            </div>
          </Specimen>
          <Specimen name="Type scale" path="tailwind.config.ts" use="Helvetica Neue throughout, with tight tracking on large sizes. Every figure uses tabular numerals.">
            <div className="space-y-3">
              <p className="text-display text-gradient-ink">Display 56</p>
              <p className="text-headline">Headline 28</p>
              <p className="text-figure tabular-nums">$97,000 · figure 40</p>
              <p className="text-sm">Body 14: Missing values are unavailable, not zero.</p>
              <p className="text-ui">UI 13: labels and compact controls</p>
              <p className="text-kicker text-muted-foreground">Label 13</p>
              <p className="text-2xs text-muted-foreground">2xs 10.5: key hints, monograms</p>
            </div>
          </Specimen>
        </SpecimenGroup>

        {/* 2. Editorial type */}
        <SpecimenGroup id="editorial" kicker="02" title="Display type">
          <Specimen name="Kicker" path="components/editorial/type.tsx" use="A short label above a headline or figure. Tones: muted, ink, brand, conflict.">
            <div className="flex flex-wrap gap-6">
              <Kicker>The lead</Kicker>
              <Kicker tone="ink">Tuesday 15 December</Kicker>
              <Kicker tone="brand">Editor&apos;s pick</Kicker>
              <Kicker tone="conflict">Sources disagree</Kicker>
            </div>
          </Specimen>
          <Specimen name="Headline and Dek" path="components/editorial/type.tsx" use="Headline in three sizes (display gets the ink gradient), with an optional standfirst underneath.">
            <div className="space-y-3">
              <Headline size="display" as="p">Monday took $9,880.</Headline>
              <Headline size="headline" as="p">Takings, day by day</Headline>
              <Headline size="title" as="p">Where things stand</Headline>
              <Dek>Net sales for recent completed days. Gaps are days without a value, not quiet days.</Dek>
            </div>
          </Specimen>
          <Specimen name="Rule" path="components/editorial/type.tsx" use="Hairline between items, a firmer line, and a fading gradient line under the masthead.">
            <div className="space-y-5">
              <Rule />
              <Rule weight="heavy" />
              <Rule weight="double" />
            </div>
          </Specimen>
          <Specimen name="Byline and PullQuote" path="components/editorial/type.tsx" use="Byline for scope and source metadata. PullQuote for a review or an explanation worth reading.">
            <div className="space-y-5">
              <Byline items={["Sales to close of Mon 14 Dec, ex GST", "Source: Lightspeed", "Collected 6:02 am"]} />
              <PullQuote attribution="Google review, 5 stars, 12 Dec">The schnitzel was the size of the plate and the staff remembered our names.</PullQuote>
            </div>
          </Specimen>
          <Specimen name="Story" path="components/editorial/story.tsx" use="A titled glass panel: label, headline, dek and actions. rule='hairline' makes a divider inside a panel instead." wide>
            <Story kicker="The lead" title="Takings, day by day" dek="Story wraps any content. Use rule='hairline' inside a column." actions={<MoreLink href="/sales">Sales desk</MoreLink>} size="headline">
              <p className="text-sm text-muted-foreground">Story content goes here.</p>
            </Story>
          </Specimen>
        </SpecimenGroup>

        {/* 3. Actions */}
        <SpecimenGroup id="actions" kicker="03" title="Actions">
          <Specimen name="Button variants" path="components/ui/button.tsx" use="Ink by default. Brand (gold) is for the single most important action on a screen.">
            <div className="flex flex-wrap gap-3">
              <Button variant="brand"><Download />Download Excel</Button>
              <Button>Default</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="link">Link</Button>
              <Button variant="destructive">Delete rule</Button>
            </div>
          </Specimen>
          <Specimen name="Button sizes and states" path="components/ui/button.tsx" use="Async buttons show a pending label and are disabled while working.">
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg">Large</Button>
              <Button>Default</Button>
              <Button size="sm">Small</Button>
              <Button size="icon" aria-label="Add"><Plus /></Button>
              <Button disabled>Refreshing…</Button>
            </div>
          </Specimen>
          <Specimen name="MoreLink" path="components/editorial/lists.tsx" use="'Continue reading' link at the foot of a story.">
            <div className="flex flex-wrap gap-6">
              <MoreLink href="/weekly-report">Read the report</MoreLink>
              <MoreLink href="/my-work">7 more in Needs you</MoreLink>
            </div>
          </Specimen>
          <Specimen name="Kbd" path="components/ui/kbd.tsx" use="Keyboard hints next to the action they trigger.">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>Search <Kbd>⌘K</Kbd></span>
              <span>Ask <Kbd>⌘J</Kbd></span>
              <span>Sidebar <Kbd>⌘B</Kbd></span>
              <span>Next item <Kbd>J</Kbd></span>
            </div>
          </Specimen>
        </SpecimenGroup>

        {/* 4. Status and identity */}
        <SpecimenGroup id="status" kicker="04" title="Status and identity">
          <Specimen name="Badge" path="components/ui/badge.tsx" use="Soft status pills. Keep the words short and put detail in a tooltip.">
            <div className="flex flex-wrap gap-2">
              <Badge variant="success">Resolved</Badge>
              <Badge variant="conflict">Sources disagree</Badge>
              <Badge variant="missing">Missing data</Badge>
              <Badge variant="info">By rule</Badge>
              <Badge variant="failed">Failed</Badge>
              <Badge variant="neutral">12 open</Badge>
              <Badge variant="brand">New</Badge>
              <Badge>Default</Badge>
              <Badge variant="outline">Outline</Badge>
            </div>
          </Specimen>
          <Specimen name="DeltaPill" path="components/data-display/stat-card.tsx" use="Change against a comparison, coloured by meaning rather than direction.">
            <div className="flex flex-wrap gap-2">
              <DeltaPill delta={{ label: "+12% on last Monday", direction: "up", tone: "good" }} />
              <DeltaPill delta={{ label: "−8% on last week", direction: "down", tone: "bad" }} />
              <DeltaPill delta={{ label: "Wastage −3%", direction: "down", tone: "good" }} />
              <DeltaPill delta={{ label: "Level", direction: "flat", tone: "neutral" }} />
            </div>
          </Specimen>
          <Specimen name="StatusDot" path="components/ui/status-dot.tsx" use="Compact status for dense chrome: the header freshness chip, sidebar badges.">
            <div className="flex flex-wrap items-center gap-5 text-sm">
              <span className="inline-flex items-center gap-2"><StatusDot tone="success" />Healthy</span>
              <span className="inline-flex items-center gap-2"><StatusDot tone="conflict" />Conflict</span>
              <span className="inline-flex items-center gap-2"><StatusDot tone="missing" />No data</span>
              <span className="inline-flex items-center gap-2"><StatusDot tone="failed" />Failing</span>
              <span className="inline-flex items-center gap-2"><StatusDot tone="success" halo={false} />No halo</span>
            </div>
          </Specimen>
          <Specimen name="IconTile" path="components/ui/icon-tile.tsx" use="Tinted square behind an icon. Tones match the statuses.">
            <div className="flex flex-wrap items-center gap-3">
              <IconTile tone="neutral"><Inbox /></IconTile>
              <IconTile tone="success"><TrendingUp /></IconTile>
              <IconTile tone="conflict"><Scale /></IconTile>
              <IconTile tone="missing"><ChefHat /></IconTile>
              <IconTile tone="info"><Bell /></IconTile>
              <IconTile tone="failed"><Bell /></IconTile>
              <IconTile tone="brand" size="lg"><Download /></IconTile>
              <IconTile tone="surface" size="md"><Inbox /></IconTile>
            </div>
          </Specimen>
          <Specimen name="SourceTile and SourceLabel" path="components/sources/source-tile.tsx" use="One monogram and colour per source, everywhere it appears." wide>
            <div className="flex flex-wrap items-center gap-6">
              {["LIGHTSPEED", "CTB", "OPENTABLE", "DEPUTY", "TANDA"].map((s) => <SourceLabel key={s} source={s} />)}
              <SourceTile source="LIGHTSPEED" size="lg" />
            </div>
          </Specimen>
        </SpecimenGroup>

        {/* 5. Forms and filters */}
        <SpecimenGroup id="forms" kicker="05" title="Forms and filters">
          <Specimen name="Input, Textarea and Label" path="components/ui/input.tsx · textarea.tsx · label.tsx" use="Always label inputs. Reasons for overrides use a textarea.">
            <div className="grid gap-4">
              <div className="space-y-1.5"><Label htmlFor="g-email">Email</Label><Input id="g-email" placeholder="manager@goldys.com.au" /></div>
              <div className="space-y-1.5"><Label htmlFor="g-reason">Reason for override</Label><Textarea id="g-reason" placeholder="Lightspeed includes the voided round; CTB doesn't." /></div>
              <div className="space-y-1.5"><Label htmlFor="g-disabled">Disabled</Label><Input id="g-disabled" disabled value="Owner only" readOnly /></div>
            </div>
          </Specimen>
          <Specimen name="Select" path="components/ui/select.tsx" use="Wrap in a labelled feature control; pages pass options and value, not trigger and items.">
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="g-select">Preferred source</Label>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger id="g-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="lightspeed">Lightspeed</SelectItem>
                  <SelectItem value="ctb">Cooking the Books</SelectItem>
                  <SelectItem value="manual">Manual decision</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Specimen>
          <Specimen name="Checkbox and Switch" path="components/ui/checkbox.tsx · switch.tsx" use="Switches for settings that apply at once; checkboxes for choices submitted together.">
            <div className="flex flex-col gap-4">
              <label className="flex items-center gap-2 text-sm"><Checkbox defaultChecked />Include food</label>
              <label className="flex items-center gap-2 text-sm"><Checkbox />Include beverage</label>
              <label className="flex items-center gap-2 text-sm"><Switch checked={incomplete} onCheckedChange={setIncomplete} />Show incomplete data</label>
            </div>
          </Specimen>
          <Specimen name="RadioGroup and RadioCard" path="components/ui/radio-group.tsx" use="Choosing between options that each need a line of explanation.">
            <RadioGroup value={focus} onValueChange={setFocus} className="grid gap-2">
              {[["business", "Whole business", "Everything, highest risk first."], ["kitchen", "Kitchen", "Food cost, invoices, suppliers and stock."]].map(([value, label, detail]) => (
                <RadioCard key={value} htmlFor={`g-r-${value}`} selected={focus === value}>
                  <RadioGroupItem id={`g-r-${value}`} value={value} />
                  <span><span className="block font-medium">{label}</span><span className="block text-xs text-muted-foreground">{detail}</span></span>
                </RadioCard>
              ))}
            </RadioGroup>
          </Specimen>
          <Specimen name="DatePicker" path="components/ui/date-picker.tsx" use="Single dates, ISO in and out, en-AU display.">
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="g-date">First week (Monday)</Label>
              <DatePicker id="g-date" value={date} onChange={setDate} />
            </div>
          </Specimen>
          <Specimen name="TimeRangeSelector" path="components/ui/time-range-selector.tsx" use="Reporting ranges with presets.">
            <TimeRangeSelector value={range} onChange={setRange} />
          </Specimen>
          <Specimen name="ToggleGroup" path="components/ui/toggle-group.tsx" use="Filters and sub-views. Use `attached` for a joined control.">
            <ToggleGroup type="single" attached value={view} onValueChange={(v) => v && setView(v)} aria-label="Period">
              <ToggleGroupItem value="day">Day</ToggleGroupItem>
              <ToggleGroupItem value="week">Week</ToggleGroupItem>
              <ToggleGroupItem value="month">Month</ToggleGroupItem>
            </ToggleGroup>
          </Specimen>
          <Specimen name="Tabs" path="components/ui/tabs.tsx" use="Segmented sub-views within one page.">
            <Tabs defaultValue="payments">
              <TabsList>
                <TabsTrigger value="payments">Payments</TabsTrigger>
                <TabsTrigger value="items">Sale items</TabsTrigger>
                <TabsTrigger value="deleted">Deleted orders</TabsTrigger>
              </TabsList>
              <TabsContent value="payments" className="pt-3 text-sm text-muted-foreground">Payments by tender.</TabsContent>
              <TabsContent value="items" className="pt-3 text-sm text-muted-foreground">Every line sold.</TabsContent>
              <TabsContent value="deleted" className="pt-3 text-sm text-muted-foreground">Voids and deletions.</TabsContent>
            </Tabs>
          </Specimen>
        </SpecimenGroup>

        {/* 6. Cards and figures */}
        <SpecimenGroup id="figures" kicker="06" title="Cards and figures">
          <Specimen name="FigureStat and FigureRow" path="components/editorial/figure.tsx" use="Large figures separated by hairlines. Null renders '—' with a reason, never 0." wide>
            <FigureRow>
              <FigureStat label="Latest day" value="$9,880" delta={{ label: "12% up on last Monday", direction: "up", tone: "good" }} note="Mon 14 Dec" />
              <FigureStat label="Booked today" value="132" note="98 bookings · 4 no-shows" spark={[90, 110, 96, 140, 160, 120, 132]} />
              <FigureStat label="Food cost" value={null} missingReason="Needs verified purchases and sales" />
              <FigureStat label="Labour cost" value="$18,420" delta={{ label: "4% over roster", direction: "up", tone: "bad" }} help="Recorded wages, not full employment cost." />
            </FigureRow>
          </Specimen>
          <Specimen name="StatCard" path="components/data-display/stat-card.tsx" use="A boxed single figure with delta, sparkline, help and footer. Used across the desks.">
            <div className="grid gap-4 sm:grid-cols-2">
              <StatCard label="Sales" value="$97,000" icon={TrendingUp} delta={{ label: "+8%", direction: "up", tone: "good" }} hint="Week to Sunday" spark={SALES} help="Net sales ex GST." />
              <StatCard label="Recorded wastage" value="—" hint="4/7 dates with values" qualifications={{ notices: ["Incomplete: 3 days have no wastage records"] }} />
            </div>
          </Specimen>
          <Specimen name="Card" path="components/ui/card.tsx" use="Any flat surface. Header, content and footer slots.">
            <Card>
              <CardHeader><CardTitle className="text-lg">Supplier invoice INV-1091</CardTitle><CardDescription>Bidfood · received 12 Dec</CardDescription></CardHeader>
              <CardContent className="text-sm">$1,284.60 across 14 lines. PDF missing from the CSV drop.</CardContent>
              <CardFooter className="gap-2"><Button size="sm" variant="outline">Open invoice</Button><Badge variant="missing">PDF missing</Badge></CardFooter>
            </Card>
          </Specimen>
          <Specimen name="OwnerOnlyTile" path="components/states/owner-only.tsx" use="Where a figure exists but this person can't see it.">
            <OwnerOnlyTile label="Recorded wages" />
          </Specimen>
          <Specimen name="Section" path="components/layout/section.tsx" use="Titled block inside a desk page; `card` puts it on a glass panel." wide>
            <Section title="Weekly comparison" description="Recorded weekly values, with source qualifications." card actions={<Button size="sm" variant="outline">Edit targets</Button>}>
              <p className="text-sm text-muted-foreground">Section content.</p>
            </Section>
          </Specimen>
        </SpecimenGroup>

        {/* 7. Lists */}
        <SpecimenGroup id="lists" kicker="07" title="Lists">
          <Specimen name="BriefList" path="components/editorial/lists.tsx" use="Numbered things that need someone; each row links straight to its detail.">
            <BriefList
              items={[
                { id: "1", title: "Tanda feed is failing", detail: "2 failed runs; labour figures may be incomplete.", href: "/data-health", severity: "high", meta: "2 h ago" },
                { id: "2", title: "Sources disagree on Sale #4821", detail: "Lightspeed $248.50 vs Cooking the Books $212.00", href: "/reconciliation", severity: "medium" },
                { id: "3", title: "Invoice PDF missing · INV-1091", detail: "No PDF filename in the CSV", href: "/invoices", severity: "low", meta: "3 days ago" },
              ]}
            />
          </Specimen>
          <Specimen name="RankedBars" path="components/editorial/lists.tsx" use="Ranked list with proportional bars. Unknown values show '—' and no bar.">
            <RankedBars
              rows={[
                { label: "Pint Carlton Draught", value: "$7,904", share: 1, secondary: "493 sold" },
                { label: "Chicken schnitzel", value: "$5,592", share: 0.71, secondary: "211 sold" },
                { label: "Parma", value: "$3,696", share: 0.47, secondary: "132 sold" },
                { label: "Garlic aioli", value: null, share: null, flag: <Badge variant="conflict">Sources disagree</Badge> },
              ]}
            />
          </Specimen>
          <Specimen name="AskPrompt" path="components/editorial/ask-prompt.tsx" use="Front-page entry to Ask Goldy's; suggested questions prefill the composer.">
            <AskPrompt questions={["Why were sales down last Tuesday?", "Which products are growing this month?"]} />
          </Specimen>
        </SpecimenGroup>

        {/* 8. Tables */}
        <SpecimenGroup id="tables" kicker="08" title="Tables">
          <Specimen name="DataTable with column factories" path="components/data-table/data-table.tsx · columns.tsx" use="Every record list: sorting, filtering, paging. Cells never wrap; missing values show '—'." wide>
            <DataTable columns={COLUMNS} data={ROWS} filterColumn="source" filterPlaceholder="Filter by source…" pageSize={5} />
          </Specimen>
          <Specimen name="Table" path="components/ui/table.tsx" use="Report matrices that don't need sorting or paging, built into a shared presentation component." wide>
            <Table>
              <TableCaption>All weeks are Monday–Sunday, Australia/Melbourne.</TableCaption>
              <TableHeader><TableRow><TableHead>Week</TableHead><TableHead className="text-right">Sales ex GST</TableHead><TableHead className="text-right">Wastage</TableHead><TableHead className="text-right">Rating</TableHead></TableRow></TableHeader>
              <TableBody>
                <TableRow><TableCell>Mon 23 Nov – Sun 29 Nov</TableCell><TableCell className="text-right tabular-nums">$90,000.00</TableCell><TableCell className="text-right tabular-nums">$100.00</TableCell><TableCell className="text-right tabular-nums">4.5</TableCell></TableRow>
                <TableRow><TableCell>Mon 30 Nov – Sun 6 Dec</TableCell><TableCell className="text-right tabular-nums">$97,000.00</TableCell><TableCell className="text-right text-muted-foreground">—</TableCell><TableCell className="text-right tabular-nums">4.4</TableCell></TableRow>
                <TableRow data-state="selected"><TableCell>Mon 7 Dec – Sun 13 Dec</TableCell><TableCell className="text-right tabular-nums">$97,000.00</TableCell><TableCell className="text-right tabular-nums">$100.00</TableCell><TableCell className="text-right tabular-nums">4.5</TableCell></TableRow>
              </TableBody>
            </Table>
          </Specimen>
        </SpecimenGroup>

        {/* 9. Charts */}
        <SpecimenGroup id="charts" kicker="09" title="Charts">
          <Specimen name="LeadChart" path="components/editorial/lead-chart.tsx" use="The front page's single-series lead graphic. Gaps stay gaps; the best day is annotated." wide>
            <LeadChart points={LEAD} label="Net sales ex GST" />
          </Specimen>
          {CHARTS.map((w) => (
            <Specimen key={w.id} name={`AnalysisChart · ${w.title}`} path="components/widgets/analysis-chart.tsx (via WidgetRenderer)" use={w.description ?? ""}>
              <WidgetRenderer widget={w} />
            </Specimen>
          ))}
          {WIDGETS.map((w) => (
            <Specimen key={w.id} name={w.title} path="components/widgets/widget-renderer.tsx" use={`Saved-dashboard and Ask Goldy's widget: type "${w.type}".`}>
              <WidgetRenderer widget={w} />
            </Specimen>
          ))}
          <Specimen name="Sparkline" path="components/data-display/sparkline.tsx" use="Inline trend; null points break the line.">
            <Sparkline values={SALES} className="h-12 w-full" />
          </Specimen>
        </SpecimenGroup>

        {/* 10. States */}
        <SpecimenGroup id="states" kicker="10" title="States">
          <Specimen name="EmptyState" path="components/states/empty-state.tsx" use="Nothing to show yet, with the next step.">
            <EmptyState title="No invoices this week" description="Invoices appear after the next Cooking the Books drop." action={<Button size="sm" variant="outline">Open data health</Button>} />
          </Specimen>
          <Specimen name="LoadingState and Skeleton" path="components/states/loading-state.tsx · ui/skeleton.tsx" use="Skeleton rows in the shape of what is coming.">
            <div className="space-y-4"><LoadingState rows={2} /><Skeleton className="h-6 w-40" /></div>
          </Specimen>
          <Specimen name="ErrorState" path="components/states/error-state.tsx" use="A whole screen failed: cause, correlation id and a retry.">
            <ErrorState title="Couldn't load the weekly report" message="The reporting service timed out." correlationId="c0ffee-1234" onRetry={() => toast({ title: "Retrying…" })} />
          </Specimen>
          <Specimen name="InlineError" path="components/states/inline-error.tsx" use="One section failed; the rest of the page still works.">
            <InlineError>The work queue couldn&apos;t be checked. Retry from Needs you.</InlineError>
          </Specimen>
          <Specimen name="PermissionDenied" path="components/states/permission-denied.tsx" use="Visible denial instead of a silent gap.">
            <PermissionDenied subject="recorded wages" />
          </Specimen>
          <Specimen name="AwaitingData" path="components/states/awaiting-data.tsx" use="A capability that depends on a source we don't have yet.">
            <AwaitingData label="Actual COGS" description="Needs a dated stocktake at both ends of the period." reason="no closing stocktake" />
          </Specimen>
          <Specimen name="DataQualifications" path="components/data-display/data-qualifications.tsx" use="Notices that qualify a figure, behind a named control with recovery.">
            <DataQualifications label="Net sales coverage" scope="1 Dec to 14 Dec" notices={["Incomplete: 1 day has no sales value", "Lightspeed and Cooking the Books disagree on 2 days"]} recovery={{ href: "/reconciliation", label: "Review reconciliation" }} />
          </Specimen>
          <Specimen name="InformationHint" path="components/data-display/information-hint.tsx" use="A metric definition a hover away.">
            <p className="flex items-center gap-1 text-sm">Food cost % <InformationHint label="About food cost">Food purchases as a share of food sales, both ex GST, for the same dates.</InformationHint></p>
          </Specimen>
        </SpecimenGroup>

        {/* 11. Overlays and feedback */}
        <SpecimenGroup id="overlays" kicker="11" title="Overlays and feedback">
          <Specimen name="Sheet" path="components/ui/sheet.tsx" use="Detail opens in a right-hand sheet whose state lives in the URL.">
            <Sheet>
              <SheetTrigger asChild><Button variant="outline">Open sale #4821</Button></SheetTrigger>
              <SheetContent>
                <SheetHeader><SheetTitle>Sale #4821</SheetTitle><SheetDescription>Lightspeed and Cooking the Books disagree on the amount.</SheetDescription></SheetHeader>
                <div className="mt-6 space-y-3 text-sm">
                  <div className="flex justify-between"><SourceLabel source="LIGHTSPEED" /><span className="tabular-nums">$248.50</span></div>
                  <div className="flex justify-between"><SourceLabel source="CTB" /><span className="tabular-nums">$212.00</span></div>
                  <Separator />
                  <Button className="w-full">Use Lightspeed value</Button>
                </div>
              </SheetContent>
            </Sheet>
          </Specimen>
          <Specimen name="Dialog" path="components/ui/dialog.tsx" use="Confirm irreversible actions; name the consequence.">
            <Dialog>
              <DialogTrigger asChild><Button variant="outline">Delete rule…</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Delete this resolution rule?</DialogTitle><DialogDescription>14 past decisions will be recomputed using source priority.</DialogDescription></DialogHeader>
                <DialogFooter><DialogClose asChild><Button variant="outline">Keep rule</Button></DialogClose><DialogClose asChild><Button variant="destructive">Delete rule</Button></DialogClose></DialogFooter>
              </DialogContent>
            </Dialog>
          </Specimen>
          <Specimen name="Popover, Tooltip and HoverCard" path="components/ui/popover.tsx · tooltip.tsx · hover-card.tsx" use="Popover for small forms, tooltip for labels, hover card for previews.">
            <div className="flex flex-wrap gap-3">
              <Popover>
                <PopoverTrigger asChild><Button variant="outline" size="sm">Popover</Button></PopoverTrigger>
                <PopoverContent className="w-64 text-sm">Weekly targets carry forward until changed.</PopoverContent>
              </Popover>
              <Tooltip>
                <TooltipTrigger asChild><Button variant="outline" size="sm">Tooltip</Button></TooltipTrigger>
                <TooltipContent>3 of 9 latest runs completed</TooltipContent>
              </Tooltip>
              <HoverCard>
                <HoverCardTrigger asChild><Button variant="link" size="sm">Pint Carlton Draught</Button></HoverCardTrigger>
                <HoverCardContent className="text-sm">493 sold · $7,904 · beverage · draught beer</HoverCardContent>
              </HoverCard>
            </div>
          </Specimen>
          <Specimen name="DropdownMenu" path="components/ui/dropdown-menu.tsx" use="Row and page actions that don't need to be visible all the time.">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuLabel>Weekly report</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem>Prepare issue</DropdownMenuItem>
                <DropdownMenuItem>Report history</DropdownMenuItem>
                <DropdownMenuItem>Edit targets</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </Specimen>
          <Specimen name="Toast" path="components/feedback/toast.tsx" use="Feedback after a write. Undo only where the backend can reverse it.">
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" size="sm" onClick={() => toast({ title: "Override saved", description: "Sale #4821 now uses the Lightspeed value.", tone: "success" })}>Success toast</Button>
              <Button variant="outline" size="sm" onClick={() => toast({ title: "Couldn't save the override", description: "The server didn't respond. Try again.", tone: "error" })}>Error toast</Button>
              <Button variant="outline" size="sm" onClick={() => toast({ title: "Report snapshot prepared", tone: "info", action: { label: "Open", onClick: () => undefined } })}>With action</Button>
            </div>
          </Specimen>
          <Specimen name="Alert" path="components/ui/alert.tsx" use="A page-level message that stays until the cause is fixed.">
            <div className="space-y-3">
              <Alert><Bell className="size-4" /><AlertTitle>Demo data</AlertTitle><AlertDescription>Figures on this screen are not production.</AlertDescription></Alert>
              <Alert variant="destructive"><Bell className="size-4" /><AlertTitle>Tanda feed failing</AlertTitle><AlertDescription>Labour figures after 12 Dec may be incomplete.</AlertDescription></Alert>
            </div>
          </Specimen>
        </SpecimenGroup>

        {/* 12. Navigation and structure */}
        <SpecimenGroup id="navigation" kicker="12" title="Navigation and structure">
          <Specimen name="PageHeader" path="components/layout/page-header.tsx" use="Every desk page's title row: title, dek, status and actions." wide>
            <PageHeader title="Stock cover" description="Days of cover for the top items, and the days stock won't last." status={<Badge variant="conflict">2 short</Badge>} actions={<Button variant="outline" size="sm">Refresh</Button>} />
          </Specimen>
          <Specimen name="Breadcrumb" path="components/ui/breadcrumb.tsx" use="The header's where-am-I: group, desk, page.">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem><BreadcrumbLink href="#">Desks</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink href="#">Kitchen</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>Stock cover</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </Specimen>
          <Specimen name="Collapsible" path="components/ui/collapsible.tsx" use="Hide detail that most people don't need: change history, fields that agree.">
            <Collapsible>
              <CollapsibleTrigger asChild><Button variant="ghost" size="sm">Show 6 fields that agree</Button></CollapsibleTrigger>
              <CollapsibleContent className="pt-2 text-sm text-muted-foreground">Date, covers, tender, table, staff member and GST all match across sources.</CollapsibleContent>
            </Collapsible>
          </Specimen>
          <Specimen name="Avatar and Separator" path="components/ui/avatar.tsx · separator.tsx" use="People in the user menu and assignments; separators between toolbar groups.">
            <div className="flex items-center gap-4">
              <Avatar><AvatarFallback>SG</AvatarFallback></Avatar>
              <Separator orientation="vertical" className="h-8" />
              <Avatar><AvatarFallback>KM</AvatarFallback></Avatar>
              <span className="text-sm text-muted-foreground">Assigned to the kitchen manager</span>
            </div>
          </Specimen>
        </SpecimenGroup>
      </div>
    </TooltipProvider>
  );
}
