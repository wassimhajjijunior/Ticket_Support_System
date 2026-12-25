import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async redirects() {
    return [
      { source: "/AllTickets", destination: "/app/tickets", permanent: true },
      { source: "/AllTickets/:id", destination: "/app/tickets/:id", permanent: true },
      { source: "/Clients", destination: "/app/people", permanent: true },
      { source: "/Agents", destination: "/app/agents", permanent: true },
      { source: "/Settings", destination: "/app/settings", permanent: true },
      { source: "/register", destination: "/signup", permanent: false },
    ];
  },
  async rewrites() {
    const origin = process.env.API_ORIGIN ?? "http://localhost:8080";
    return [{ source: "/api/:path*", destination: `${origin}/:path*` }];
  },
};

export default nextConfig;
