"use client";

import { parseAsStringLiteral, useQueryState, useQueryStates } from "nuqs";
import { useMemo } from "react";
import { samePeriod, venueToday, weekOf, type Period } from "./period";
import type { Scenario } from "@/lib/plan/scenario";
import { NEEDS_YOU_KEY, REVIEW_SENTIMENTS, SORT_DIRECTIONS, type ReviewSentimentFilter, type ShiftFilter, parseAsAskFrom, parseAsNeedsYou, parseAsRecord, parseAsShiftFilter, RECORD_KEY, SCENARIO_URL_KEYS, scenarioParsers, stockSheetParsers, urlStateParsers, withUrlState, type Scope, type StocktakeChangeFilter } from "./parsers";

export function useUrlState() {
  const [state, setState] = useQueryStates(urlStateParsers, { shallow: false });
  const today = useMemo(() => venueToday(), []);
  const thisWeek = weekOf(today);
  return {
    today,
    period: state.period ?? thisWeek,
    scope: state.scope,
    setPeriod: (period: Period) => setState({ period: samePeriod(period, thisWeek) ? null : period }),
    setScope: (scope: Scope) => setState({ scope }),
    hrefWithState: (pathname: string) => withUrlState(pathname, state),
  };
}

export function useAskFrom(): string | null {
  const [from] = useQueryState("from", parseAsAskFrom);
  return from;
}

export function useOpenRecord() {
  const [record, setRecord] = useQueryState(RECORD_KEY, parseAsRecord);
  return {
    record,
    openRecord: (id: string) => void setRecord(id),
    closeRecord: () => void setRecord(null),
  };
}

export function useOpenSale() {
  const [record, setRecord] = useQueryState(RECORD_KEY, parseAsRecord.withOptions({ shallow: false, history: "push" }));
  return {
    sale: record,
    openSale: (saleNumber: string) => void setRecord(saleNumber),
    closeSale: () => void setRecord(null),
  };
}

export function useServerRecord() {
  const [record, setRecord] = useQueryState(RECORD_KEY, parseAsRecord.withOptions({ shallow: false, history: "push", scroll: false }));
  return {
    record,
    openRecord: (id: string) => void setRecord(id),
    closeRecord: () => void setRecord(null),
  };
}

export function useSourceSheet() {
  const [, setState] = useQueryStates({ [RECORD_KEY]: parseAsRecord, runid: parseAsRecord }, { shallow: false, history: "push", scroll: false });
  return { closeSheet: () => void setState({ [RECORD_KEY]: null, runid: null }) };
}

export function usePaymentTypeFilter(): [string | null, (value: string | null) => void] {
  const [state, setState] = useQueryStates({ ptype: parseAsAskFrom, page: parseAsAskFrom }, { shallow: false, scroll: false });
  return [state.ptype, value => void setState({ ptype: value, page: null })];
}

export function useSaleCategory(): [string | null, (value: string | null) => void] {
  const [state, setState] = useQueryStates({ category: parseAsAskFrom, page: parseAsAskFrom }, { shallow: false, scroll: false });
  return [state.category, value => void setState({ category: value, page: null })];
}

export type UrlTableSort = { column: string; direction: (typeof SORT_DIRECTIONS)[number] };

export function useTableSort({ server = false }: { server?: boolean } = {}): [UrlTableSort | null, (sort: UrlTableSort) => void] {
  const [state, setState] = useQueryStates(
    { sort: parseAsAskFrom, dir: parseAsStringLiteral(SORT_DIRECTIONS), page: parseAsAskFrom },
    { shallow: !server, scroll: false },
  );
  const value = state.sort ? { column: state.sort, direction: state.dir ?? "desc" } : null;
  return [value, next => void setState({ sort: next.column, dir: next.direction, page: null })];
}

export function useCardView<T extends string>(key: string, views: readonly T[]): [T, (view: T) => void] {
  const [value, setValue] = useQueryState(key, parseAsAskFrom.withOptions({ scroll: false }));
  const view = views.find(candidate => candidate === value) ?? views[0];
  return [view, next => void setValue(next === views[0] ? null : next)];
}

export function useSaleSearch(): [string, (value: string) => void] {
  const [state, setState] = useQueryStates(
    { q: parseAsAskFrom, page: parseAsAskFrom },
    { shallow: false, scroll: false, throttleMs: 400 },
  );
  return [state.q ?? "", value => void setState({ q: value.trim() ? value : null, page: null })];
}

export function useNeedsYouExpanded(): [boolean, (expanded: boolean) => void] {
  const [value, setValue] = useQueryState(NEEDS_YOU_KEY, parseAsNeedsYou);
  return [value === "all", expanded => void setValue(expanded ? "all" : null)];
}

function validDay(day: number | null): number | null {
  return day !== null && Number.isInteger(day) && day >= 0 && day <= 6 ? day : null;
}

export function useScenario() {
  const [state, setState] = useQueryStates(scenarioParsers, { urlKeys: SCENARIO_URL_KEYS, throttleMs: 300 });
  const scenario: Scenario = {
    ...state,
    trafficDays: state.trafficDays.filter(day => validDay(day) !== null),
    sessionDay: validDay(state.sessionDay),
  };
  return {
    scenario,
    update: ({ trafficDays, ...rest }: Partial<Scenario>) => void setState(trafficDays ? { ...rest, trafficDays: [...trafficDays] } : rest),
    reset: () => void setState(null),
  };
}

export function useStockSheet() {
  const [state, setState] = useQueryStates({ [RECORD_KEY]: parseAsRecord, ...stockSheetParsers }, { scroll: false });
  return {
    filter: state.chg,
    search: state.sq ?? "",
    setComparison: (id: number | null) => void setState({ vs: id }, { shallow: false, history: "push" }),
    setFilter: (filter: StocktakeChangeFilter) => void setState({ chg: filter }),
    setSearch: (value: string) => void setState({ sq: value.trim() ? value : null }, { throttleMs: 300 }),
    close: () => void setState({ [RECORD_KEY]: null, vs: null, chg: null, sq: null }, { shallow: false, history: "push" }),
  };
}

export function useReviewSentiment(): [ReviewSentimentFilter | null, (value: ReviewSentimentFilter | null) => void] {
  const [value, setValue] = useQueryState("sentiment", parseAsStringLiteral(REVIEW_SENTIMENTS).withOptions({ shallow: false, scroll: false }));
  return [value, next => void setValue(next)];
}

export function useShiftFilter(): [ShiftFilter | null, (value: ShiftFilter | null) => void] {
  const [value, setValue] = useQueryState("show", parseAsShiftFilter.withOptions({ scroll: false }));
  return [value, next => void setValue(next)];
}
