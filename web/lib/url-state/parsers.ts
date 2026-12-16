import { createLoader, createParser, createSerializer, parseAsString, parseAsStringLiteral } from "nuqs/server";
import { parsePeriod, serializePeriod, samePeriod } from "./period";

export const SCOPES = ["food", "bev", "both"] as const;
export type Scope = (typeof SCOPES)[number];

export const parseAsPeriod = createParser({
  parse: parsePeriod,
  serialize: serializePeriod,
  eq: samePeriod,
});

export const parseAsScope = parseAsStringLiteral(SCOPES).withDefault("both");

export const urlStateParsers = {
  period: parseAsPeriod,
  scope: parseAsScope,
};

export const loadUrlState = createLoader(urlStateParsers);

export const withUrlState = createSerializer(urlStateParsers);

export const parseAsAskFrom = parseAsString;

export const RECORD_KEY = "record";

export const parseAsRecord = parseAsString;

export const NEEDS_YOU_KEY = "needs";

export const parseAsNeedsYou = parseAsStringLiteral(["all"] as const);
