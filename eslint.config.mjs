import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Every database call is async; a missed `await` would silently drop a write or error.
  {
    files: ["src/**/*.ts", "src/**/*.tsx", "e2e/**/*.ts"],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-misused-promises": "error",
    },
  },
  // The API contract is bundled into the CLI: it may only import server code for types.
  {
    files: ["src/api/contract/**/*.ts", "cli/src/**/*.ts"],
    ignores: ["cli/src/**/*.test.ts", "cli/src/test-harness.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/db/*",
                "@/server/*",
                "@/lib/*",
                "@/api/server/*",
                "**/src/db/**",
                "**/src/server/**",
                "**/src/lib/**",
                "**/api/server/**",
              ],
              allowTypeImports: true,
              message:
                "The contract ships in the CLI bundle; import server code with `import type` only.",
            },
            {
              group: ["next", "next/*", "drizzle-orm", "drizzle-orm/*", "react"],
              message: "Not available in the CLI.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "cli/dist/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Launch-video working files from /brag (git-ignored).
    "brag-output*/**",
  ]),
]);

export default eslintConfig;
