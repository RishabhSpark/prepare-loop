import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { handleApi } from "../../src/api/server/dispatch";
import type { Db } from "../../src/db/client";
import type { Io } from "./io";
import { run } from "./program";

/** Serves the real /api/v1 dispatcher over HTTP on a random port, backed by `db`. */
export async function startApi(db: Db): Promise<{ url: string; close: () => Promise<void> }> {
  const server: Server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const url = new URL(req.url ?? "/", "http://localhost");
    const request = new Request(url, {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: req.method === "GET" ? undefined : Buffer.concat(chunks),
    });
    const segments = url.pathname.replace(/^\/api\/v1\//, "").split("/");
    const response = await handleApi(request, segments, async () => db);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

export type Cli = {
  // Parsed --json output; tests poke at arbitrary shapes.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (...argv: string[]): Promise<{ code: number; stdout: string; stderr: string; json: any }>;
  io: Io;
  dir: string;
  stdin: string;
  onOpenBrowser: (url: string) => void | Promise<void>;
  /** Programs the CLI tried to run (e.g. npm for `upgrade`). */
  execs: string[][];
  cleanup: () => void;
};

/** A CLI with its own config directory and captured output. */
export function makeCli(env: Record<string, string | undefined> = {}): Cli {
  const dir = mkdtempSync(path.join(tmpdir(), "prepareloop-cli-"));
  let out = "";
  let err = "";
  let pendingOpen: Promise<void> = Promise.resolve();
  const cli = (async (...argv: string[]) => {
    out = "";
    err = "";
    const code = await run(argv, cli.io);
    await pendingOpen;
    let json: unknown = undefined;
    try {
      json = JSON.parse(out);
    } catch {
      // not JSON output
    }
    return { code, stdout: out, stderr: err, json };
  }) as Cli;
  cli.dir = dir;
  cli.stdin = "";
  cli.onOpenBrowser = () => {};
  cli.execs = [];
  cli.io = {
    // Never the real hosted app: a test that forgets --url fails fast instead.
    env: { PREPARELOOP_CONFIG_DIR: dir, PREPARELOOP_DEFAULT_URL: "http://127.0.0.1:9", ...env },
    stdout: (s) => {
      out += s;
    },
    stderr: (s) => {
      err += s;
    },
    readStdin: async () => cli.stdin,
    interactive: false,
    confirm: async () => false,
    openBrowser: (url) => {
      pendingOpen = Promise.resolve(cli.onOpenBrowser(url));
    },
    sleep: async () => {
      await pendingOpen;
    },
    fetch: globalThis.fetch,
    hostname: () => "test-host",
    homedir: () => dir,
    platform: process.platform,
    exec: async (command, args) => {
      cli.execs.push([command, ...args]);
      return 0;
    },
  };
  cli.cleanup = () => rmSync(dir, { recursive: true, force: true });
  return cli;
}
