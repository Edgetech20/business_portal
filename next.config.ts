import type { NextConfig } from "next";

// The backend listens on this computer only, so the browser reaches it through here. See scripts/run.mjs.
const api = `http://127.0.0.1:${process.env.API_PORT || 4000}/api/:path*`;

// domain.com is the website and admin.domain.com is the portal. On localhost or a plain IP address both open, so the office can work without a domain.
const portal = [{ type: "host" as const, value: "admin\\..+" }];
const website = [{ type: "host" as const, value: "(?!admin\\.|localhost$|[\\d.]+$).+" }];

const config: NextConfig = {
  poweredByHeader: false,
  // The first WhatsApp message waits for Chrome to open, which can pass the usual 30 seconds
  experimental: { proxyTimeout: 120_000 },
  turbopack: { root: __dirname },
  redirects: async () => [{ source: "/", has: portal, destination: "/login", permanent: false }],
  rewrites: async () => ({
    // The website has one page. Portal pages and the portal's API are not found there.
    beforeFiles: [{ source: "/:path((?!_next/|api/route$|icon\\.svg$).+)", has: website, destination: "/not-on-the-website" }],
    afterFiles: [{ source: "/api/:path*", destination: api }],
    fallback: [],
  }),
};

export default config;
