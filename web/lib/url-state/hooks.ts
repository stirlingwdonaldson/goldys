"use client";

import { useQueryState, useQueryStates } from "nuqs";
import { useMemo } from "react";
import { samePeriod, venueToday, weekOf, type Period } from "./period";
import { parseAsAskFrom, parseAsRecord, RECORD_KEY, urlStateParsers, withUrlState, type Scope } from "./parsers";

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
