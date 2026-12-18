import type { AskAnswer, AskEvent, AskThread } from "./ask-schema";
import { ApiError } from "./errors";
import type { Api, AskThreadSummary } from "./types";

type DemoAskApi = Pick<Api, "askGoldys" | "listAskThreads" | "getAskThread">;

interface DemoReply {
  text: string;
  answer: AskAnswer;
}

const AS_OF = "2026-12-15T21:00:00Z";

const SALES_REPLY: DemoReply = {
  text: "Net sales last week were $41,280, $1,720 (4.0%) below the $43,000 target.\n\n"
    + "The gap came from Food:\n"
    + "- **Food** $24,910, $1,990 under target, mostly Tuesday and Wednesday dinner.\n"
    + "- **Bev** $16,370, $270 over target.\n\n"
    + "Friday and Saturday were on target; the midweek dinners are where to look.",
  answer: {
    asOf: AS_OF,
    notices: [],
    trace: [{
      tool: "query_metric",
      description: "Net sales by day for last week, split by Food and Bev",
      provenance: [{ metric: "sales.net", range: { from: "2026-12-07", to: "2026-12-13" }, dataFreshness: "2026-12-15T02:10:00Z", missingPeriods: [], trust: { state: "VERIFIED", freshness: "FRESH" } }],
    }],
    widgets: [
      { id: "net-sales", type: "stat", title: "Net sales", value: 41280, format: "currency", hint: "Target $43,000" },
      {
        id: "daily-sales", type: "bar-chart", title: "Net sales by day", yFormat: "currency", stacked: true,
        series: [
          { key: "food", label: "Food", points: [["Mon", 2210], ["Tue", 2480], ["Wed", 2620], ["Thu", 3390], ["Fri", 5120], ["Sat", 5480], ["Sun", 3610]].map(([x, y]) => ({ x: String(x), y: Number(y) })) },
          { key: "bev", label: "Bev", points: [["Mon", 1180], ["Tue", 1240], ["Wed", 1390], ["Thu", 2210], ["Fri", 3860], ["Sat", 4320], ["Sun", 2170]].map(([x, y]) => ({ x: String(x), y: Number(y) })) },
        ],
      },
    ],
  },
};

const LABOUR_REPLY: DemoReply = {
  text: "Labour was 31.2% of net sales last week, against a 30% target.\n\n"
    + "Thursday has no timesheets from Tanda yet, so this figure covers six of seven days "
    + "and will change once Thursday arrives. Wages are highest relative to sales on Tuesday "
    + "and Wednesday, the same midweek dinners where sales fell short.",
  answer: {
    asOf: AS_OF,
    notices: ["Labour is not yet validated for the weekly report."],
    trace: [{
      tool: "query_metric",
      description: "Labour % by day for last week",
      provenance: [{ metric: "labour.percent", range: { from: "2026-12-07", to: "2026-12-13" }, dataFreshness: "2026-12-15T02:10:00Z", missingPeriods: ["2026-12-10"], trust: { state: "INCOMPLETE", freshness: "FRESH" } }],
    }],
    widgets: [
      { id: "labour-percent", type: "stat", title: "Labour %", value: 0.312, format: "percent", hint: "Target 30%" },
      {
        id: "labour-days", type: "table", title: "Wages by day",
        columns: [{ key: "day", label: "Day" }, { key: "wages", label: "Wages", format: "currency" }, { key: "percent", label: "Labour %", format: "percent" }],
        rows: [
          { day: "Mon", wages: 1020, percent: 0.302 },
          { day: "Tue", wages: 1210, percent: 0.326 },
          { day: "Wed", wages: 1290, percent: 0.321 },
          { day: "Thu", wages: null, percent: null },
          { day: "Fri", wages: 2690, percent: 0.299 },
          { day: "Sat", wages: 2930, percent: 0.299 },
          { day: "Sun", wages: 1820, percent: 0.315 },
        ],
      },
    ],
  },
};

const OTHER_REPLY: DemoReply = {
  text: "Your best sellers last week by net sales were the chicken parma, the 300g scotch fillet "
    + "and house lager pints. The parma was also the most-sold item on Tuesday, when Food fell "
    + "furthest behind target.",
  answer: {
    asOf: AS_OF,
    notices: [],
    trace: [{
      tool: "top_sellers",
      description: "Top items by net sales for last week",
      provenance: [{ metric: "sales.items", range: { from: "2026-12-07", to: "2026-12-13" }, dataFreshness: "2026-12-15T02:10:00Z", missingPeriods: [], trust: { state: "CONFLICTED", freshness: "FRESH" } }],
    }],
    widgets: [{
      id: "top-items", type: "ranked-list", title: "Top sellers",
      items: [
        { label: "Chicken parma", primary: "$3,180", secondary: "142 sold", badge: "unresolved" },
        { label: "Scotch fillet 300g", primary: "$2,760", secondary: "62 sold" },
        { label: "House lager pint", primary: "$2,410", secondary: "268 sold" },
      ],
    }],
  },
};

const MIX_REPLY: DemoReply = {
  text: "Tap beer was the biggest share of last week's sales at 38%, then wine and parmas.\n\n"
    + "Against the week before, wine and steaks grew while snacks slipped. "
    + "Cooking the Books hasn't said when it last refreshed the category list, so treat the split as provisional.",
  answer: {
    asOf: AS_OF,
    notices: [],
    trace: [
      {
        tool: "run_metric_analysis",
        description: "Net sales by category for last week",
        provenance: [{ metric: "sales.category_net", range: { from: "2026-12-07", to: "2026-12-13" }, dataFreshness: "2026-12-15T02:10:00Z", missingPeriods: [], trust: { state: "RESOLVED_BY_RULE", freshness: "FRESH" } }],
      },
      {
        tool: "run_metric_analysis",
        description: "Net sales by category for the week before",
        provenance: [{ metric: "sales.category_net", range: { from: "2026-11-30", to: "2026-12-06" }, dataFreshness: null, missingPeriods: [], trust: { state: "SINGLE_SOURCE", freshness: "UNKNOWN" } }],
      },
      { tool: "describe_metrics", description: "Looked up how category sales are defined", provenance: [] },
    ],
    widgets: [
      {
        id: "category-share", type: "chart", kind: "DONUT", title: "Share of net sales by category", yFormat: "currency", stacked: false, horizontal: false,
        description: "Values in AUD. Shares are of the selected query only.",
        series: [{ key: "q0", label: "Net sales · 7–13 Dec", points: [["Tap beer", 15200], ["Wine", 8400], ["Parmas", 7900], ["Steaks", 5600], ["Snacks", 2900]].map(([x, y]) => ({ x: String(x), y: Number(y) })) }],
      },
      {
        id: "category-weeks", type: "chart", kind: "BAR", title: "Net sales by category, week on week", yFormat: "currency", stacked: false, horizontal: true,
        series: [
          { key: "q0", label: "7–13 Dec", points: [["Tap beer", 15200], ["Wine", 8400], ["Parmas", 7900], ["Steaks", 5600], ["Snacks", 2900]].map(([x, y]) => ({ x: String(x), y: Number(y) })) },
          { key: "q1", label: "30 Nov – 6 Dec", points: [["Tap beer", 15000], ["Wine", 7600], ["Parmas", 8100], ["Steaks", 5100], ["Snacks", 3300]].map(([x, y]) => ({ x: String(x), y: Number(y) })) },
        ],
      },
      {
        id: "category-radial", type: "chart", kind: "RADIAL", title: "Category sales, radial", yFormat: "currency", stacked: false, horizontal: false,
        description: "Radial scale ends at the largest observed value; it is not a target.",
        series: [
          { key: "q0", label: "7–13 Dec", points: [["Tap beer", 15200], ["Wine", 8400], ["Parmas", 7900]].map(([x, y]) => ({ x: String(x), y: Number(y) })) },
          { key: "q1", label: "30 Nov – 6 Dec", points: [["Tap beer", 15000], ["Wine", 7600], ["Parmas", 8100]].map(([x, y]) => ({ x: String(x), y: Number(y) })) },
        ],
      },
    ],
  },
};

function replyFor(question: string): DemoReply {
  const text = question.toLowerCase();
  if (/mix|share|split|categor/.test(text)) return MIX_REPLY;
  if (/labou?r|wage|roster|staff/.test(text)) return LABOUR_REPLY;
  if (/sales|target|revenue|takings|on track/.test(text)) return SALES_REPLY;
  return OTHER_REPLY;
}

const THREADS: AskThread[] = [
  {
    id: "5d0f6a0e-4c3b-4a8e-9a43-0a6f0e1c2b11",
    title: "Why was Food under target last week?",
    messages: [
      { id: "m1", role: "user", content: "Why was Food under target last week?", toolTrace: [], createdAt: "2026-12-15T08:11:00Z" },
      { id: "m2", role: "assistant", content: SALES_REPLY.text, toolTrace: SALES_REPLY.answer.trace, createdAt: "2026-12-15T08:12:00Z" },
    ],
  },
  {
    id: "a4c2e7b9-1f3d-4e6a-8b5c-2d9f7e3a1c44",
    title: "Labour % last week",
    messages: [
      { id: "m3", role: "user", content: "What was labour % last week?", toolTrace: [], createdAt: "2026-12-15T07:40:00Z" },
      { id: "m4", role: "assistant", content: LABOUR_REPLY.text, toolTrace: LABOUR_REPLY.answer.trace, createdAt: "2026-12-15T07:41:00Z" },
    ],
  },
];

const delay = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});

async function* streamReply(reply: DemoReply, signal?: AbortSignal): AsyncGenerator<AskEvent> {
  await delay(400, signal);
  for (const word of reply.text.split(/(?<=\s)/)) {
    yield { type: "text", delta: word };
    await delay(18, signal);
  }
  yield { type: "answer", answer: reply.answer };
}

export function createDemoAskApi(): DemoAskApi {
  return {
    async askGoldys(input, signal) {
      return streamReply(replyFor(input.message), signal);
    },

    async listAskThreads(): Promise<AskThreadSummary[]> {
      return THREADS.map(thread => ({
        id: thread.id,
        title: thread.title,
        updatedAt: thread.messages.at(-1)!.createdAt,
        lastPreview: thread.messages.at(-1)!.content.split("\n")[0],
      }));
    },

    async getAskThread(id) {
      const thread = THREADS.find(candidate => candidate.id === id);
      if (!thread) throw new ApiError("NOT_PERMITTED", "You do not have permission to perform this action.", undefined, undefined, { status: 403, kind: "http" });
      return thread;
    },
  };
}
