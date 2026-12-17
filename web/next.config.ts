import type { NextConfig } from "next"

const backendOrigin = process.env.BACKEND_ORIGIN ?? "http://localhost:8080"
const classicOrigin = process.env.CLASSIC_ORIGIN ?? "http://localhost:3002"

const nextConfig: NextConfig = {
  output: "standalone",

  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${backendOrigin}/api/:path*` },
      { source: "/classic", destination: `${classicOrigin}/classic` },
      { source: "/classic/:path*", destination: `${classicOrigin}/classic/:path*` },
    ]
  },
}

export default nextConfig
