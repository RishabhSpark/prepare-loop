import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Io } from "./io";

/**
 * Two files in the config directory (`~/.config/prepare-loop` by default):
 * - `config.json`: profiles (account → app URL) and the current one. Not secret.
 * - `credentials.json`: tokens per profile. Written with mode 0600.
 *
 * A profile is a signed-in account, named after its email by `login`. The CLI points at the
 * hosted app out of the box, so most people never type a URL; `--url` (or PREPARELOOP_URL)
 * is for running against your own copy, such as http://localhost:3000 in development.
 */

export type ProfileConfig = { url: string };
export type Config = { defaultProfile?: string; profiles: Record<string, ProfileConfig> };
export type Credential = {
  token: string;
  email: string | null;
  access: "read" | "write";
  expiresAt: string;
};

/** The hosted app. PREPARELOOP_DEFAULT_URL replaces it (self-hosting, and the tests). */
export const HOSTED_URL = "https://prepare-loop.vercel.app";

export function defaultUrl(io: Io): string {
  return (io.env.PREPARELOOP_DEFAULT_URL || HOSTED_URL).replace(/\/+$/, "");
}

export function configDir(io: Io): string {
  if (io.env.PREPARELOOP_CONFIG_DIR) return io.env.PREPARELOOP_CONFIG_DIR;
  if (io.platform === "win32" && io.env.APPDATA) return path.join(io.env.APPDATA, "prepare-loop");
  const base = io.env.XDG_CONFIG_HOME || path.join(io.homedir(), ".config");
  return path.join(base, "prepare-loop");
}

const configFile = (io: Io) => path.join(configDir(io), "config.json");
export const credentialsFile = (io: Io) => path.join(configDir(io), "credentials.json");

function readJson<T>(file: string, fallback: T): T {
  if (!existsSync(file)) return fallback;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    throw new Error(`${file} is not valid JSON; fix or delete it`);
  }
}

function writePrivate(file: string, value: unknown) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
  chmodSync(file, 0o600); // also tightens a file that already existed
}

export function readConfig(io: Io): Config {
  const c = readJson<Partial<Config>>(configFile(io), {});
  return { defaultProfile: c.defaultProfile, profiles: c.profiles ?? {} };
}

export function writeConfig(io: Io, config: Config) {
  writePrivate(configFile(io), config);
}

export function readCredentials(io: Io): Record<string, Credential> {
  return readJson<Record<string, Credential>>(credentialsFile(io), {});
}

export function saveCredential(io: Io, profile: string, credential: Credential | null) {
  const all = readCredentials(io);
  if (credential) all[profile] = credential;
  else delete all[profile];
  writePrivate(credentialsFile(io), all);
}

/** True if the credentials file is readable by other users (POSIX only). */
export function credentialsTooOpen(io: Io): boolean {
  const file = credentialsFile(io);
  if (io.platform === "win32" || !existsSync(file)) return false;
  return (statSync(file).mode & 0o077) !== 0;
}

export type Target = {
  /** The account (profile) in use, or null when nobody is signed in. */
  profile: string | null;
  url: string;
  token: string | null;
  credential: Credential | null;
  /** Where the token came from, for `status` and `doctor`. */
  tokenSource: "env" | "credentials" | null;
};

const trim = (url: string) => url.replace(/\/+$/, "");

/**
 * Which app and token a command uses: flags, then environment, then the current profile, then
 * the hosted app. A profile's token is only ever sent to the app it was issued by, so
 * `--url` pointing somewhere else never leaks it.
 */
export function resolveTarget(io: Io, flags: { profile?: string; url?: string }): Target {
  const config = readConfig(io);
  const profile = flags.profile ?? io.env.PREPARELOOP_PROFILE ?? config.defaultProfile ?? null;
  const saved = profile ? config.profiles[profile]?.url : undefined;
  const url = trim(flags.url ?? io.env.PREPARELOOP_URL ?? saved ?? defaultUrl(io));
  const stored = profile ? (readCredentials(io)[profile] ?? null) : null;
  const credential = stored && (!saved || trim(saved) === url) ? stored : null;
  const envToken = io.env.PREPARELOOP_TOKEN || null;
  return {
    profile,
    url,
    token: envToken ?? credential?.token ?? null,
    credential: envToken ? null : credential,
    tokenSource: envToken ? "env" : credential ? "credentials" : null,
  };
}

/** Saves a signed-in account and makes it the current one. */
export function rememberProfile(io: Io, profile: string, url: string) {
  const config = readConfig(io);
  config.profiles[profile] = { url };
  config.defaultProfile = profile;
  writeConfig(io, config);
}

/** Forgets an account; if it was current, the next one left (if any) takes over. */
export function forgetProfile(io: Io, profile: string) {
  const config = readConfig(io);
  delete config.profiles[profile];
  if (config.defaultProfile === profile) config.defaultProfile = Object.keys(config.profiles)[0];
  writeConfig(io, config);
  saveCredential(io, profile, null);
}
