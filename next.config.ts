import type { NextConfig } from "next";

// "/" is the public website and "/portal" the portal, in one app
const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@prisma/adapter-mariadb", "mariadb", "baileys"],
  turbopack: { root: __dirname },
};

export default config;
