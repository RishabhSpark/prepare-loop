import type { NextConfig } from "next";
import pkg from "./package.json";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // The release version, baked in at build time (shown by /api/health and in the app).
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version },
  // 90 is for the landing page's product screenshots, where 75 blurs small UI text.
  images: { qualities: [75, 90] },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders(process.env.NODE_ENV === "production") }];
  },
  // The runtime schema check reads the migration journal, which nothing imports.
  outputFileTracingIncludes: {
    "/*": ["./drizzle/pg/meta/_journal.json", "./drizzle/sqlite/meta/_journal.json"],
  },
};

export default nextConfig;
