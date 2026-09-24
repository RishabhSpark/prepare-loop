export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export type Sleep = (ms: number) => Promise<void>;

export const realSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * fetch with retries for rate limiting (429) and server errors (5xx), using exponential
 * backoff and honouring Retry-After. Other responses are returned as they are.
 */
export async function fetchWithRetry(
  fetchFn: Fetch,
  url: string,
  init: RequestInit = {},
  {
    retries = 3,
    baseDelayMs = 500,
    sleep = realSleep,
  }: { retries?: number; baseDelayMs?: number; sleep?: Sleep } = {},
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetchFn(url, init);
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= retries) return res;
    const retryAfter = Number(res.headers.get("retry-after"));
    const delay =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 60_000)
        : baseDelayMs * 2 ** attempt;
    await sleep(delay);
  }
}
