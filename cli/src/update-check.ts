import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { configDir } from "./config";
import type { Io } from "./io";
import { CLI_VERSION } from "./version";

/**
 * A once-a-day check for a newer `prepareloop` on npm. It never slows a command down (the
 * answer is cached and the request has a short timeout), never runs for --json or
 * non-interactive use, and is off with PREPARELOOP_NO_UPDATE_CHECK=1.
 */

export const PACKAGE_NAME = "prepareloop";
const REGISTRY = "https://registry.npmjs.org";
const DAY_MS = 24 * 3600 * 1000;

type Cache = { checkedAt: number; latest: string | null };

/** 1.10.0 > 1.9.3; pre-release tags are ignored (a plain release wins). */
export function isNewer(candidate: string, current: string): boolean {
  const parse = (v: string) =>
    v
      .replace(/^v/, "")
      .split("-")[0]!
      .split(".")
      .map((n) => Number(n) || 0);
  const [a, b] = [parse(candidate), parse(current)];
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

export async function latestVersion(io: Io, timeoutMs = 1500): Promise<string | null> {
  try {
    const res = await io.fetch(`${REGISTRY}/${PACKAGE_NAME}/latest`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const { version } = (await res.json()) as { version?: string };
    return typeof version === "string" ? version : null;
  } catch {
    return null;
  }
}

const cacheFile = (io: Io) => path.join(configDir(io), "update-check.json");

function readCache(io: Io): Cache | null {
  try {
    return existsSync(cacheFile(io))
      ? (JSON.parse(readFileSync(cacheFile(io), "utf8")) as Cache)
      : null;
  } catch {
    return null;
  }
}

function writeCache(io: Io, cache: Cache) {
  try {
    mkdirSync(configDir(io), { recursive: true, mode: 0o700 });
    writeFileSync(cacheFile(io), JSON.stringify(cache));
  } catch {
    // Not being able to cache is fine; we'll just check again next time.
  }
}

export function updateChecksEnabled(io: Io, json: boolean): boolean {
  return (
    io.interactive &&
    !json &&
    !io.env.PREPARELOOP_NO_UPDATE_CHECK &&
    !io.env.CI &&
    CLI_VERSION !== "dev"
  );
}

/** Starts the daily check; the returned function prints a notice if one is due. */
export function startUpdateCheck(io: Io, now = Date.now()): () => Promise<void> {
  const cache = readCache(io);
  const fresh = cache && now - cache.checkedAt < DAY_MS;
  const pending = fresh
    ? Promise.resolve(cache.latest)
    : latestVersion(io).then((latest) => {
        writeCache(io, { checkedAt: now, latest });
        return latest;
      });
  return async () => {
    const latest = await pending;
    if (latest && isNewer(latest, CLI_VERSION)) {
      io.stderr(
        `\nprepareloop ${latest} is available (you have ${CLI_VERSION}). Run \`prepareloop upgrade\`.\n`,
      );
    }
  };
}
