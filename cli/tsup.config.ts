import { readFileSync } from "node:fs";
import { defineConfig } from "tsup";

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as {
  version: string;
};

/** One self-contained file: the CLI plus the shared contract, zod and commander. */
export default defineConfig({
  entry: { prepareloop: "cli/src/main.ts" },
  outDir: "cli/dist",
  format: ["esm"],
  platform: "node",
  target: "node22",
  bundle: true,
  noExternal: [/.*/],
  splitting: false,
  sourcemap: false,
  clean: true,
  minify: false,
  banner: { js: "#!/usr/bin/env node" },
  outExtension: () => ({ js: ".js" }),
  define: { __CLI_VERSION__: JSON.stringify(version) },
  // The agent skill ships inside the CLI.
  loader: { ".md": "text" },
  tsconfig: "tsconfig.json",
});
