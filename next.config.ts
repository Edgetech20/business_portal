import type { NextConfig } from "next";

// domain.com is the website and admin.domain.com is the portal. On localhost or a plain IP address both open, so the office can work without a domain.
const portal = [{ type: "host" as const, value: "admin\\..+" }];
const website = [{ type: "host" as const, value: "(?!admin\\.|localhost$|[\\d.]+$).+" }];

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@prisma/adapter-mariadb", "mariadb", "baileys"],
  turbopack: { root: __dirname },
  redirects: async () => [{ source: "/", has: portal, destination: "/login", permanent: false }],
  rewrites: async () => ({
    // The website has one page. Portal pages and the portal's API are not found there.
    beforeFiles: [{ source: "/:path((?!_next/|api/route$|icon\\.svg$).+)", has: website, destination: "/not-on-the-website" }],
    afterFiles: [],
    fallback: [],
  }),
};

export default config;
