/** Where sign-in sends you when there's no (usable) `next` path: the app's home. */
export const DEFAULT_NEXT_PATH = "/today";

/** A same-site path to return to after sign-in, or `DEFAULT_NEXT_PATH` if `value` isn't one. */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return DEFAULT_NEXT_PATH;
  if (value.startsWith("//") || value.startsWith("/\\") || /[\r\n]/.test(value))
    return DEFAULT_NEXT_PATH;
  return value;
}
