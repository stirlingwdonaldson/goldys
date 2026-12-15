import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const backendOrigin = process.env.BACKEND_ORIGIN ?? "http://localhost:8080";
// `bun run design`: answer /api/me from a local stub so the app renders signed in
// with demo data and no backend. Never set in production.
const designPreview = process.env.DESIGN_PREVIEW === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,

  async redirects() {
    return [{ source: "/connectors", destination: "/data-health", permanent: true }];
  },

  output: "standalone",

  outputFileTracingRoot: __dirname,

  async rewrites() {
    return {
      beforeFiles: designPreview ? [{ source: "/api/me", destination: "/design-preview/me" }] : [],
      afterFiles: [{ source: "/api/:path*", destination: `${backendOrigin}/api/:path*` }],
      fallback: [],
    };
  },
};

const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN;

export default withSentryConfig(nextConfig, {
  sentryUrl: process.env.SENTRY_URL || undefined,
  org: process.env.SENTRY_ORG || undefined,
  project: process.env.SENTRY_PROJECT || undefined,
  authToken: sentryAuthToken,
  release: {
    name: process.env.SENTRY_RELEASE || undefined,
    create: Boolean(sentryAuthToken),
  },
  sourcemaps: { disable: !sentryAuthToken },
  widenClientFileUpload: true,

  telemetry: false,
  silent: !process.env.CI,
});
