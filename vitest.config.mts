import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Imports of .md files become strings, as they do in the CLI bundle. */
const markdownAsText = {
  name: "markdown-as-text",
  transform(code: string, id: string) {
    return id.endsWith(".md")
      ? { code: `export default ${JSON.stringify(code)};`, map: null }
      : null;
  },
};

export default defineConfig({
  plugins: [markdownAsText],
  resolve: {
    tsconfigPaths: true,
    // Server modules import "server-only", which throws outside React Server Components.
    alias: {
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Postgres tests (PGlite) migrate a fresh database per file, which can take a few seconds.
    testTimeout: 20_000,
    hookTimeout: 30_000,
    include: ["src/**/*.test.ts", "cli/src/**/*.test.ts"],
  },
});
