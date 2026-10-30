/**
 * One JSON line for a server error, for the host's log search. Only the path (no query
 * string, which can carry OAuth codes), the route and the error are included: never
 * headers, cookies or request bodies.
 */
export function formatRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routePath: string; routeType: string },
): string {
  const err = error instanceof Error ? error : new Error(String(error));
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest: unknown }).digest)
      : undefined;
  return JSON.stringify({
    level: "error",
    msg: "request error",
    method: request.method,
    path: request.path.split("?")[0],
    route: context.routePath,
    type: context.routeType,
    digest,
    error: err.message,
    stack: err.stack,
  });
}
