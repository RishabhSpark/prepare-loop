import { describe, expect, it, vi } from "vitest";
import { GmailClient } from "./gmail";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("GmailClient", () => {
  it("pages through message ids", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(json({ messages: [{ id: "1" }, { id: "2" }], nextPageToken: "p2" }))
      .mockResolvedValueOnce(json({ messages: [{ id: "3" }] }));
    const client = new GmailClient(async () => "token", fetchFn);
    expect(await client.listMessageIds("newer_than:30d")).toEqual(["1", "2", "3"]);
    const second = new URL(fetchFn.mock.calls[1]![0] as string);
    expect(second.searchParams.get("pageToken")).toBe("p2");
    expect(second.searchParams.get("q")).toBe("newer_than:30d");
  });

  it("requests metadata only and decodes the snippet", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      json({
        id: "m1",
        snippet: "We&#39;d like to talk &amp; more",
        internalDate: "1790000000000",
        payload: {
          headers: [
            { name: "From", value: "Acme <jobs@acme.example>" },
            { name: "Subject", value: "Interview" },
            { name: "Date", value: "Thu, 24 Sep 2026" },
          ],
        },
      }),
    );
    const client = new GmailClient(async () => "token", fetchFn);
    expect(await client.getMessage("m1")).toEqual({
      id: "m1",
      from: "Acme <jobs@acme.example>",
      subject: "Interview",
      date: "Thu, 24 Sep 2026",
      internalDate: 1790000000000,
      snippet: "We'd like to talk & more",
    });
    const url = new URL(fetchFn.mock.calls[0]![0] as string);
    expect(url.searchParams.get("format")).toBe("metadata");
    expect(url.searchParams.getAll("metadataHeaders")).toEqual(["From", "Subject", "Date"]);
    expect(fetchFn.mock.calls[0]![1].method ?? "GET").toBe("GET");
  });

  it("refreshes the token once when Gmail says it has expired", async () => {
    const tokens = vi.fn(async (force: boolean) => (force ? "fresh" : "stale"));
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response("expired", { status: 401 }))
      .mockResolvedValueOnce(json({ emailAddress: "me@gmail.com" }));
    const client = new GmailClient(tokens, fetchFn);
    expect(await client.profileEmail()).toBe("me@gmail.com");
    expect(fetchFn.mock.calls[1]![1].headers.Authorization).toBe("Bearer fresh");
  });

  it("surfaces persistent errors", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response("nope", { status: 403 }));
    await expect(new GmailClient(async () => "t", fetchFn).profileEmail()).rejects.toThrow(/403/);
  });
});
