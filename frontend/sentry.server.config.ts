

import * as Sentry from "@sentry/nextjs";
import {
  dataCollection,
  beforeSend,
  beforeSendTransaction,
  beforeBreadcrumb,
} from "./lib/sentry-options";

const dsn = process.env.SENTRY_DSN;

Sentry.init({
  traceLifecycle: "static",
  dsn: dsn || undefined,
  enabled: Boolean(dsn),
  environment: process.env.SENTRY_ENVIRONMENT || "local",
  release: process.env.SENTRY_RELEASE || undefined,
  dataCollection,
  beforeSend,
  beforeSendTransaction,
  beforeBreadcrumb,
  tracesSampleRate: 1.0,

  ignoreTransactions: ["/monitoring"],
});
