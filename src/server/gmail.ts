import { HttpError, fetchWithRetry, type Fetch, type Sleep } from "./http";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export type GmailMessage = {
  id: string;
  from: string;
  subject: string;
  /** Raw Date header. */
  date: string;
  /** Epoch ms Gmail recorded the message at. */
  internalDate: number;
  snippet: string;
};

/**
 * Read-only Gmail API access. Only message *metadata* (From, Subject, Date) and Gmail's
 * short snippet are ever requested — never message bodies, and nothing that modifies mail.
 */
export class GmailClient {
  constructor(
    private readonly getAccessToken: (forceRefresh: boolean) => Promise<string>,
    private readonly fetchFn: Fetch = fetch,
    private readonly sleep?: Sleep,
  ) {}

  private async get<T>(path: string): Promise<T> {
    let res = await this.request(path, false);
    if (res.status === 401) res = await this.request(path, true); // expired: refresh once
    if (!res.ok) throw new HttpError(res.status, `Gmail API returned ${res.status}`);
    return (await res.json()) as T;
  }

  private async request(path: string, forceRefresh: boolean) {
    const token = await this.getAccessToken(forceRefresh);
    return fetchWithRetry(
      this.fetchFn,
      `${API}${path}`,
      { headers: { Authorization: `Bearer ${token}` } },
      this.sleep ? { sleep: this.sleep } : {},
    );
  }

  async profileEmail(): Promise<string> {
    const p = await this.get<{ emailAddress: string }>("/profile");
    return p.emailAddress;
  }

  /** Ids of messages matching `query`, newest first, up to `max`. */
  async listMessageIds(query: string, max = 200): Promise<string[]> {
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        q: query,
        maxResults: String(Math.min(100, max - ids.length)),
      });
      if (pageToken) params.set("pageToken", pageToken);
      const page = await this.get<{ messages?: { id: string }[]; nextPageToken?: string }>(
        `/messages?${params}`,
      );
      ids.push(...(page.messages ?? []).map((m) => m.id));
      pageToken = page.nextPageToken;
    } while (pageToken && ids.length < max);
    return ids;
  }

  async getMessage(id: string): Promise<GmailMessage> {
    const params = new URLSearchParams({ format: "metadata" });
    for (const h of ["From", "Subject", "Date"]) params.append("metadataHeaders", h);
    const m = await this.get<{
      id: string;
      snippet?: string;
      internalDate?: string;
      payload?: { headers?: { name: string; value: string }[] };
    }>(`/messages/${encodeURIComponent(id)}?${params}`);
    const header = (name: string) =>
      m.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
    return {
      id: m.id,
      from: header("From"),
      subject: header("Subject"),
      date: header("Date"),
      internalDate: Number(m.internalDate ?? 0),
      snippet: decodeEntities(m.snippet ?? ""),
    };
  }
}

/** Gmail snippets are HTML-escaped. */
function decodeEntities(text: string): string {
  return text
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
