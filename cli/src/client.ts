import { CONTRACT_VERSION } from "../../src/api/contract";
import { CliError } from "./errors";
import type { Io } from "./io";

type Envelope =
  | { ok: true; data: unknown; contract?: number }
  | {
      ok: false;
      error: { code: string; message: string; [k: string]: unknown };
      contract?: number;
    };

export type ApiTarget = { url: string; token?: string | null };

let warnedAboutContract = false;

/** One HTTP call to the app's /api/v1. Throws CliError for every kind of failure. */
export async function apiRequest(
  io: Io,
  target: ApiTarget,
  path: string,
  { body, method = "POST" }: { body?: unknown; method?: "GET" | "POST" } = {},
): Promise<{ data: unknown; contract: number | null }> {
  let response: Response;
  try {
    response = await io.fetch(`${target.url}/api/v1/${path}`, {
      method,
      headers: {
        accept: "application/json",
        ...(method === "POST" ? { "content-type": "application/json" } : {}),
        ...(target.token ? { authorization: `Bearer ${target.token}` } : {}),
      },
      body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new CliError("unreachable", `Can't reach Prepare Loop at ${target.url}`);
  }
  let json: Envelope;
  try {
    json = (await response.json()) as Envelope;
  } catch {
    throw new CliError(
      "bad_response",
      `${target.url} didn't answer like an Prepare Loop app (HTTP ${response.status}). Is the URL right?`,
    );
  }
  const header = response.headers.get("x-prepareloop-contract");
  const contract = header ? Number(header) : null;
  if (contract !== null && contract > CONTRACT_VERSION && !warnedAboutContract) {
    warnedAboutContract = true;
    io.stderr(
      `Note: the app is newer than this CLI (contract ${contract} vs ${CONTRACT_VERSION}). Upgrade with \`prepareloop upgrade\`.\n`,
    );
  }
  if (!json.ok) {
    const { code, message, ...details } = json.error;
    throw new CliError(code, message, details);
  }
  return { data: json.data, contract };
}

/** Runs an operation as the signed-in user. */
export async function callOperation(
  io: Io,
  target: ApiTarget,
  name: string,
  input: Record<string, unknown>,
  { confirm = false }: { confirm?: boolean } = {},
): Promise<unknown> {
  if (!target.token) throw new CliError("not_signed_in", "Not signed in");
  const body = confirm ? { ...input, confirm: true } : input;
  return (await apiRequest(io, target, `ops/${name}`, { body })).data;
}
