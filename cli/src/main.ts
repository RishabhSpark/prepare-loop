import { spawn } from "node:child_process";
import { hostname, homedir } from "node:os";
import { createInterface } from "node:readline/promises";
import { run } from "./program";

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function openBrowser(url: string) {
  const [command, args] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", "", url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => {}); // no browser available: the link is printed anyway
    child.unref();
  } catch {
    // ignore
  }
}

const code = await run(process.argv.slice(2), {
  env: process.env,
  stdout: (s) => process.stdout.write(s),
  stderr: (s) => process.stderr.write(s),
  readStdin,
  interactive: Boolean(process.stdin.isTTY && process.stdout.isTTY),
  confirm: async (question) => {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    try {
      return /^y(es)?$/i.test((await rl.question(`${question} [y/N] `)).trim());
    } finally {
      rl.close();
    }
  },
  openBrowser,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  fetch: globalThis.fetch,
  hostname,
  homedir,
  platform: process.platform,
  exec: (command, args) =>
    new Promise((resolve) => {
      const child = spawn(command, args, { stdio: "inherit", shell: process.platform === "win32" });
      child.on("error", () => resolve(127));
      child.on("exit", (code) => resolve(code ?? 1));
    }),
});
process.exitCode = code;
