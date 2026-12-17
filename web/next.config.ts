import type { NextConfig } from "next"

const backendOrigin = process.env.BACKEND_ORIGIN ?? "http://localhost:8080"
const classicOrigin = process.env.CLASSIC_ORIGIN ?? "http://localhost:3002"

// Old-app routes the owner view has no page for yet: send bookmarks to the classic app.
const CLASSIC_ONLY_ROUTES = [
  "ask-goldys", "change-password", "conversations", "dashboard", "dashboards", "data-health",
  "entity-map", "flow-lab", "forecasting", "kitchen", "logs", "my-work", "products", "recipes",
  "reconciliation", "reservations", "resolution-rules", "reviews", "sales-detail", "staff",
  "stock-cover", "stocktakes", "wastage", "weekly-report",
]

const nextConfig: NextConfig = {
  output: "standalone",

  async redirects() {
    return CLASSIC_ONLY_ROUTES.flatMap(route => [
      { source: `/${route}`, destination: `/classic/${route}`, permanent: false },
      { source: `/${route}/:path*`, destination: `/classic/${route}/:path*`, permanent: false },
    ])
  },

  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${backendOrigin}/api/:path*` },
      { source: "/classic", destination: `${classicOrigin}/classic` },
      { source: "/classic/:path*", destination: `${classicOrigin}/classic/:path*` },
    ]
  },
}

export default nextConfig
