import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const backendOrigin = process.env.BACKEND_ORIGIN ?? "http://localhost:8080";
const designPreview = process.env.DESIGN_PREVIEW === "1";
const basePath = process.env.NEXT_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,

  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },

  async redirects() {
    return [{ source: "/connectors", destination: "/data-health", permanent: true }];
  },

  output: "standalone",

  outputFileTracingRoot: __dirname,

  async rewrites() {
    return {
      beforeFiles: designPreview ? [{ source: "/api/me", destination: "/design-preview/me" }] : [],
      afterFiles: [{ source: "/api/:path*", destination: `${backendOrigin}/api/:path*`, basePath: false }],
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
