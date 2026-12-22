import { createLoader, createSerializer, parseAsInteger, parseAsString, parseAsStringLiteral } from "nuqs/server";
import { parseAsRecord, RECORD_KEY, urlStateParsers } from "./parsers";

export const SOURCE_RESULT_KEY = "run";

export const SOURCE_RESULTS = ["started", "denied", "failed"] as const;

export type SourceResult = (typeof SOURCE_RESULTS)[number];

export const SOURCE_RUN_KEY = "runid";

export const RETRY_RESULT_KEY = "retry";

export const RETRY_RESULTS = ["checked", "denied", "failed"] as const;

export type RetryResult = (typeof RETRY_RESULTS)[number];

export const sourcesParsers = {
  [RECORD_KEY]: parseAsRecord,
  [SOURCE_RESULT_KEY]: parseAsStringLiteral(SOURCE_RESULTS),
  [SOURCE_RUN_KEY]: parseAsString,
  [RETRY_RESULT_KEY]: parseAsStringLiteral(RETRY_RESULTS),
};

export const loadSourcesState = createLoader(sourcesParsers);

export const withSourcesState = createSerializer({ ...urlStateParsers, ...sourcesParsers });

export const CONFLICT_TABS = ["daily", "products", "rules"] as const;

export type ConflictTab = (typeof CONFLICT_TABS)[number];

export const DECISION_RESULT_KEY = "saved";

export const DECISION_RESULTS = ["saved", "global", "denied", "failed", "invalid"] as const;

export type DecisionResult = (typeof DECISION_RESULTS)[number];

export const conflictsParsers = {
  tab: parseAsStringLiteral(CONFLICT_TABS).withDefault("daily"),
  page: parseAsInteger.withDefault(1),
  [RECORD_KEY]: parseAsRecord,
  [DECISION_RESULT_KEY]: parseAsStringLiteral(DECISION_RESULTS),
};

export const loadConflictsState = createLoader(conflictsParsers);

export const withConflictsState = createSerializer({ ...urlStateParsers, ...conflictsParsers });

export const reviewParsers = {
  [RECORD_KEY]: parseAsRecord,
  [SOURCE_RESULT_KEY]: parseAsStringLiteral(SOURCE_RESULTS),
  [DECISION_RESULT_KEY]: parseAsStringLiteral(DECISION_RESULTS),
};

export const loadReviewState = createLoader(reviewParsers);

export const withReviewState = createSerializer({ ...urlStateParsers, ...reviewParsers });

export const auditParsers = { page: parseAsInteger.withDefault(1) };

export const loadAuditState = createLoader(auditParsers);

export const withAuditState = createSerializer({ ...urlStateParsers, ...auditParsers });
