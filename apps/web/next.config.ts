import type { NextConfig } from "next";

const api = process.env.OPERIA_API_URL ?? "http://127.0.0.1:4000";
const config: NextConfig = {
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  transpilePackages: ["@operia/contracts"],
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};
export default config;
