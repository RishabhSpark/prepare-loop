import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The runtime schema check reads the migration journal, which nothing imports.
  outputFileTracingIncludes: {
    "/*": ["./drizzle/pg/meta/_journal.json", "./drizzle/sqlite/meta/_journal.json"],
  },
};

export default nextConfig;
