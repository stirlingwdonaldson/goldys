

export type ApiErrorCode =
  | "NOT_PERMITTED"
  | "VALIDATION_FAILED"
  | "INVALID_CREDENTIALS"
  | "CONNECTOR_AUTH_FAILED"
  | "CONNECTOR_FETCH_FAILED"
  | "CONNECTOR_SCHEMA_MISMATCH"
  | "MATCH_AMBIGUOUS"
  | "OVERRIDE_CONFLICT"
  | "WORKSPACE_CONFLICT"
  | "RECOMPUTATION_PENDING"
  | "NETWORK_ERROR"
  | "UNPARSEABLE_RESPONSE"
  | "UNEXPECTED_STATUS"
  | "REQUEST_CONFIGURATION_ERROR"
  | "AUTH_REQUIRED"
  | "UNEXPECTED_REDIRECT"
  | "UNEXPECTED_CONTENT_TYPE"
  | "INVALID_RESPONSE";

export type ApiErrorKind = "network" | "http" | "protocol" | "integrity" | "unexpected";

export interface ApiDiagnostic {
  path: readonly (string | number)[];
  code: string;
}

export interface ApiErrorDetails {
  status?: number;
  kind?: ApiErrorKind;
  cause?: unknown;
  diagnostics?: readonly ApiDiagnostic[];
}

export class ApiError extends Error {
  readonly code: string;
  readonly correlationId?: string;
  readonly fields: Record<string, string>;
  readonly status?: number;
  readonly kind: ApiErrorKind;
  readonly diagnostics: readonly ApiDiagnostic[];

  constructor(code: string, message: string, correlationId?: string, fields?: Record<string, string>, details: ApiErrorDetails = {}) {
    super(message, { cause: details.cause });
    this.name = "ApiError";
    this.code = code;
    this.correlationId = correlationId;
    this.fields = fields ?? {};
    this.status = details.status;
    this.kind = details.kind ?? "unexpected";
    this.diagnostics = details.diagnostics ?? [];
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isAbortError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}
