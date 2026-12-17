
import * as Sentry from "@sentry/nextjs";
import {
  dataCollection,
  beforeSend,
  beforeSendTransaction,
  beforeBreadcrumb,
} from "./lib/sentry-options";
import { withBasePath } from "./lib/base-path";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  traceLifecycle: "static",
  dsn: dsn || undefined,
  enabled: Boolean(dsn),
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || "local",
  release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || undefined,

  tunnel: withBasePath("/monitoring"),

  dataCollection,
  beforeSend,
  beforeSendTransaction,
  beforeBreadcrumb,

  tracesSampleRate: 1.0,
  integrations:

    process.env.NEXT_PUBLIC_SENTRY_FEEDBACK === "true"
      ? [Sentry.feedbackIntegration({ colorScheme: "system", showBranding: false })]
      : [],
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
