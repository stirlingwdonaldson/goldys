"use client";

import { catchError, type ErrorInfo } from "next/error";
import { LoadError } from "./load-error";

function SectionError({ what }: { what: string }, { retry }: ErrorInfo) {
  return <LoadError what={what} onRetry={retry} className="rounded-xl ring-1 ring-foreground/10" />;
}

export const SectionBoundary = catchError(SectionError);
