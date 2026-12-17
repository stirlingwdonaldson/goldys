import { createLoader, parseAsString, parseAsStringLiteral } from "nuqs/server";

export const PASSWORD_PROBLEMS = ["short", "mismatch", "rejected", "unavailable"] as const;
export type PasswordProblem = (typeof PASSWORD_PROBLEMS)[number];

export const VENUE_RESULTS = ["saved", "invalid", "denied", "failed"] as const;
export type VenueResult = (typeof VENUE_RESULTS)[number];

export const USERS_RESULTS = ["created", "renamed", "deactivated", "reactivated", "reset", "invalid", "denied", "failed"] as const;
export type UsersResult = (typeof USERS_RESULTS)[number];

export const loadPasswordState = createLoader({ error: parseAsStringLiteral(PASSWORD_PROBLEMS), next: parseAsString });

export const loadVenueResult = createLoader({ venue: parseAsStringLiteral(VENUE_RESULTS) });

export const loadUsersResult = createLoader({ users: parseAsStringLiteral(USERS_RESULTS) });
