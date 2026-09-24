declare const __CLI_VERSION__: string | undefined;

/** Injected at build time from cli/package.json; "dev" when running from source. */
export const CLI_VERSION: string = typeof __CLI_VERSION__ === "string" ? __CLI_VERSION__ : "dev";
