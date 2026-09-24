import { describe, expect, it, vi } from "vitest";
import { fetchWithRetry } from "./http";

const response = (status: number, headers: Record<string, string> = {}) =>
  new Response("x", { status, headers });

describe("fetchWithRetry", () => {
  it("retries 429 and 5xx with backoff, then succeeds", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(response(429))
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200));
    const sleep = vi.fn().mockResolvedValue(undefined);
    const res = await fetchWithRetry(fetchFn, "https://x", {}, { sleep, baseDelayMs: 100 });
    expect(res.status).toBe(200);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([100, 200]);
  });

  it("honours Retry-After", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(response(429, { "retry-after": "2" }))
      .mockResolvedValueOnce(response(200));
    const sleep = vi.fn().mockResolvedValue(undefined);
    await fetchWithRetry(fetchFn, "https://x", {}, { sleep });
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it("gives up after the retry budget and doesn't retry client errors", async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const always429 = vi.fn().mockResolvedValue(response(429));
    expect((await fetchWithRetry(always429, "https://x", {}, { sleep, retries: 2 })).status).toBe(
      429,
    );
    expect(always429).toHaveBeenCalledTimes(3);
    const notFound = vi.fn().mockResolvedValue(response(404));
    expect((await fetchWithRetry(notFound, "https://x", {}, { sleep })).status).toBe(404);
    expect(notFound).toHaveBeenCalledTimes(1);
  });
});
