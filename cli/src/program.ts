import { Command, CommanderError, Option } from "commander";
import { CONTRACT_VERSION, OPERATIONS, type Operation } from "../../src/api/contract";
import { convertValue, fieldsOf, type Field } from "./args";
import { apiRequest, callOperation } from "./client";
import {
  credentialsFile,
  credentialsTooOpen,
  defaultUrl,
  forgetProfile,
  readConfig,
  readCredentials,
  rememberProfile,
  resolveTarget,
  saveCredential,
  writeConfig,
  type Target,
} from "./config";
import { CliError, EXIT, hintFor } from "./errors";
import { makeStyle, table, type Style } from "./format";
import type { Io } from "./io";
import { render } from "./render";
import {
  AGENT_NAMES,
  AGENTS,
  installSkill,
  installTargets,
  installedSkills,
  skillDir,
  skillState,
} from "./skill";
import {
  isNewer,
  latestVersion,
  PACKAGE_NAME,
  startUpdateCheck,
  updateChecksEnabled,
} from "./update-check";
import { CLI_VERSION } from "./version";

type GlobalOptions = {
  json?: boolean;
  profile?: string;
  url?: string;
  yes?: boolean;
  quiet?: boolean;
  color?: boolean;
};

type Runtime = { io: Io; style: Style; opts: GlobalOptions; target: Target };

/** Parses argv, runs the command and returns the exit code. Never calls process.exit. */
export async function run(argv: string[], io: Io): Promise<number> {
  const updateNotice =
    updateChecksEnabled(io, argv.includes("--json")) && argv[0] !== "upgrade"
      ? startUpdateCheck(io)
      : null;
  const code = await runCommand(argv, io);
  await updateNotice?.();
  return code;
}

async function runCommand(argv: string[], io: Io): Promise<number> {
  let json = argv.includes("--json");
  const program = buildProgram(io);
  try {
    await program.parseAsync(argv, { from: "user" });
    return EXIT.ok;
  } catch (error) {
    json ||= Boolean((program.opts() as GlobalOptions).json);
    if (error instanceof CommanderError) {
      // --help and --version end here too, having already printed.
      if (error.code === "commander.helpDisplayed" || error.code === "commander.version") {
        return EXIT.ok;
      }
      if (error.code === "commander.help") return EXIT.ok;
      return report(io, json, new CliError("usage", error.message.replace(/^error: /, "")));
    }
    if (error instanceof CliError) {
      if ((error as CliError & { silent?: boolean }).silent) return error.exitCode;
      return report(io, json, error);
    }
    return report(
      io,
      json,
      new CliError("internal", error instanceof Error ? error.message : String(error)),
    );
  }
}

function report(io: Io, json: boolean, error: CliError): number {
  if (json) {
    io.stdout(
      JSON.stringify(
        { ok: false, error: { code: error.code, message: error.message, ...error.details } },
        null,
        2,
      ) + "\n",
    );
  } else {
    io.stderr(`Error: ${error.message}\n`);
    const candidates = error.details.candidates;
    if (Array.isArray(candidates) && candidates.length > 0) {
      io.stderr(
        `Did you mean one of:\n${candidates.map((c) => `  ${JSON.stringify(c)}`).join("\n")}\n`,
      );
    }
    const fields = error.details.fields as Record<string, string> | undefined;
    if (fields && Object.keys(fields).length > 1) {
      for (const [k, v] of Object.entries(fields)) io.stderr(`  ${k}: ${v}\n`);
    }
    const hint = hintFor(error.code);
    if (hint) io.stderr(`${hint}\n`);
  }
  return error.exitCode;
}

function runtime(io: Io, cmd: Command): Runtime {
  const opts = cmd.optsWithGlobals() as GlobalOptions;
  const color = opts.color !== false && io.interactive && !io.env.NO_COLOR && !opts.json;
  return { io, opts, style: makeStyle(color), target: resolveTarget(io, opts) };
}

function requireUrl(rt: Runtime): string {
  return rt.target.url;
}

function print(rt: Runtime, operation: string, data: unknown) {
  if (rt.opts.json) rt.io.stdout(JSON.stringify({ ok: true, data }, null, 2) + "\n");
  else if (!rt.opts.quiet) rt.io.stdout(render(operation, data, rt.style) + "\n");
}

export function buildProgram(io: Io): Command {
  const program = new Command("prepareloop")
    .description(
      "Prepare Loop from the terminal: your plan, DSA revision, system design, applications, interviews, stories and offers.\nAdd --json to any command for machine-readable output.",
    )
    .version(CLI_VERSION, "-v, --version")
    .option("--json", "print one JSON document ({ ok, data } or { ok, error })")
    .option(
      "--profile <account>",
      "which signed-in account to use (default: the last one you signed in as, or `profile use`)",
    )
    .option(
      "--url <url>",
      "the app to talk to (default: the hosted app; e.g. http://localhost:3000 for your own copy)",
    )
    .option("-y, --yes", "don't ask before destructive operations")
    .option("-q, --quiet", "print nothing on success")
    .option("--no-color", "disable colours")
    .showHelpAfterError("(add --help for usage)")
    .exitOverride()
    .configureOutput({
      writeOut: (s) => io.stdout(s),
      writeErr: (s) => io.stderr(s),
      outputError: () => {}, // reported by run()
    });

  addAccountCommands(program, io);
  for (const operation of OPERATIONS) addOperationCommand(program, io, operation as Operation);
  return program;
}

/** Finds or creates the command for `path`, creating group commands on the way. */
function commandAt(program: Command, path: readonly string[]): { parent: Command; name: string } {
  let parent = program;
  for (const part of path.slice(0, -1)) {
    let next = parent.commands.find((c) => c.name() === part);
    if (!next) {
      next = parent.command(part).description(`${part} commands`);
      next.exitOverride();
    }
    parent = next;
  }
  return { parent, name: path[path.length - 1]! };
}

function addOperationCommand(program: Command, io: Io, operation: Operation) {
  const { parent, name } = commandAt(program, operation.cli.command);
  if (parent.commands.some((c) => c.name() === name)) return; // a hand-written command wins
  const fields = fieldsOf(operation.input);
  const positional = (operation.cli.positional ?? []).map((p) => fields.find((f) => f.name === p)!);
  const cmd = parent.command(name).description(operation.summary);
  cmd.exitOverride();
  for (const f of positional) {
    const label = f.kind === "array" ? `${f.flag}...` : f.flag;
    cmd.argument(f.required ? `<${label}>` : `[${label}]`, f.description);
  }
  for (const f of fields) {
    if (positional.includes(f)) continue;
    cmd.addOption(optionFor(f));
  }
  if (operation.access === "destructive") {
    cmd.addHelpText("after", "\nThis deletes or replaces data: it asks first, or pass --yes.");
  }
  if (operation.cli.examples?.length) {
    cmd.addHelpText(
      "after",
      `\nExamples:\n${operation.cli.examples.map((e) => `  $ ${e}`).join("\n")}`,
    );
  }

  cmd.action(async (...args: unknown[]) => {
    const command = args[args.length - 1] as Command;
    const rt = runtime(io, command);
    const values = command.opts() as Record<string, unknown>;
    const input: Record<string, unknown> = {};
    for (const [i, f] of positional.entries()) {
      const raw = args[i];
      if (raw === undefined) continue;
      input[f.name] = Array.isArray(raw)
        ? await Promise.all(raw.map((r: string) => convertValue(f, r, io)))
        : await convertValue(f, raw as string, io);
    }
    for (const f of fields) {
      if (positional.includes(f)) continue;
      const key = camel(f.flag);
      if (command.getOptionValueSource(key) !== "cli") continue;
      const raw = values[key];
      if (f.kind === "boolean") input[f.name] = raw;
      else if (Array.isArray(raw))
        input[f.name] = await Promise.all(raw.map((r: string) => convertValue(f, r, io)));
      else input[f.name] = await convertValue(f, raw as string, io);
    }
    const confirm =
      operation.access === "destructive" ? await confirmDestructive(rt, operation) : false;
    const data = await callOperation(
      io,
      { url: requireUrl(rt), token: rt.target.token },
      operation.name,
      input,
      {
        confirm,
      },
    );
    print(rt, operation.name, data);
  });
}

const camel = (flag: string) => flag.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

function optionFor(f: Field): Option {
  const valueName =
    f.kind === "number" ? "n" : f.date ? "date" : f.kind === "array" ? "value" : "value";
  if (f.kind === "boolean") return new Option(`--${f.flag}`, f.description);
  const option = new Option(
    `--${f.flag} <${valueName}>`,
    f.description + (f.kind === "array" ? " (repeatable)" : ""),
  );
  if (f.kind === "array")
    option.argParser((v: string, prev: string[] | undefined) => [...(prev ?? []), v]);
  if (f.choices) option.choices(f.choices);
  if (f.required) option.makeOptionMandatory();
  return option;
}

async function confirmDestructive(rt: Runtime, operation: Operation): Promise<boolean> {
  if (rt.opts.yes) return true;
  if (rt.io.interactive && !rt.opts.json) {
    if (await rt.io.confirm(`${operation.summary}. This can't be undone. Continue?`)) return true;
    throw new CliError("usage", "Cancelled");
  }
  throw new CliError(
    "confirmation_required",
    `"${operation.cli.command.join(" ")}" deletes or replaces data; pass --yes`,
  );
}

// ---------------------------------------------------------------------------
// Account commands: login, logout, status, doctor, profile
// ---------------------------------------------------------------------------

type DeviceStart = {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  interval: number;
  expiresIn: number;
};
type DeviceToken = {
  token: string;
  access: "read" | "write";
  expiresAt: string;
  email: string | null;
};

function addAccountCommands(program: Command, io: Io) {
  program
    .command("login")
    .description(
      "Sign in by approving this device in your browser (or paste a token with --token -)",
    )
    .option("--token <token>", "use an existing token; pass - to read it from stdin")
    .option("--no-browser", "don't try to open a browser; just print the link")
    .addHelpText(
      "after",
      "\nExamples:\n  $ prepareloop login                              # the hosted app, approved in your browser\n  $ prepareloop login --url http://localhost:3000  # your own copy of the app\n  $ prepareloop login --token - < token.txt",
    )
    .exitOverride()
    .action(async (options: { token?: string; browser?: boolean }, command: Command) => {
      const rt = runtime(io, command);
      const url = requireUrl(rt);
      let credential: DeviceToken;
      if (options.token) {
        const token = (options.token === "-" ? await io.readStdin() : options.token).trim();
        const me = (await callOperation(io, { url, token }, "me", {})) as {
          user: { email: string | null };
          token: { access: "read" | "write" };
        };
        credential = { token, access: me.token.access, email: me.user.email, expiresAt: "" };
      } else {
        credential = await deviceLogin(rt, url, options.browser !== false);
      }
      // The profile is the account: named after its email, unless --profile names it.
      const name = rt.opts.profile ?? credential.email ?? "default";
      const sameApp = readConfig(io).profiles[name]?.url === url;
      const previous = sameApp ? (readCredentials(io)[name]?.token ?? null) : null;
      rememberProfile(io, name, url);
      saveCredential(io, name, credential);
      if (previous && previous !== credential.token) {
        // Replace, don't accumulate: revoke the token this profile used before.
        await callOperation(io, { url, token: previous }, "auth.logout", {}).catch(() => {});
      }
      const summary = {
        profile: name,
        url,
        email: credential.email,
        access: credential.access,
        expiresAt: credential.expiresAt || null,
      };
      if (rt.opts.json) io.stdout(JSON.stringify({ ok: true, data: summary }, null, 2) + "\n");
      else if (!rt.opts.quiet) {
        io.stdout(
          `Signed in as ${rt.style.bold(credential.email ?? "you")} on ${url} (${
            credential.access === "write" ? "read + write" : "read only"
          }${credential.expiresAt ? `, expires ${credential.expiresAt.slice(0, 10)}` : ""}).\n`,
        );
      }
    });

  program
    .command("logout")
    .description("Revoke this profile's token and forget it")
    .exitOverride()
    .action(async (_: unknown, command: Command) => {
      const rt = runtime(io, command);
      if (rt.target.token && rt.target.url) {
        await callOperation(
          io,
          { url: rt.target.url, token: rt.target.token },
          "auth.logout",
          {},
        ).catch((error: unknown) => {
          if (!(error instanceof CliError) || !["unauthorized", "unreachable"].includes(error.code))
            throw error;
        });
      }
      const profile = rt.target.profile;
      if (profile) forgetProfile(io, profile);
      const data = { profile, signedOut: profile !== null };
      if (rt.opts.json) io.stdout(JSON.stringify({ ok: true, data }, null, 2) + "\n");
      else if (!rt.opts.quiet)
        io.stdout(profile ? `Signed out of ${profile}.\n` : "You weren't signed in.\n");
    });

  program
    .command("status")
    .description("Which app and account this CLI talks to, and whether it works")
    .exitOverride()
    .action(async (_: unknown, command: Command) => {
      const rt = runtime(io, command);
      const status = await checkStatus(rt);
      if (rt.opts.json) io.stdout(JSON.stringify({ ok: true, data: status }, null, 2) + "\n");
      else {
        const s = rt.style;
        io.stdout(
          [
            `App       ${status.url} ${status.reachable ? s.green("reachable") : s.red("unreachable")}`,
            `Contract  app ${status.appContract ?? "?"}, CLI ${status.cliContract}`,
            `Account   ${status.signedIn ? `${status.email} (${status.access === "write" ? "read + write" : "read only"})` : s.yellow("not signed in")}`,
            status.expiresAt ? `Expires   ${status.expiresAt.slice(0, 10)}` : "",
          ]
            .filter(Boolean)
            .join("\n") + "\n",
        );
      }
      if (!status.reachable) throw quietExit(EXIT.unavailable);
      if (!status.signedIn) throw quietExit(EXIT.auth);
    });

  program
    .command("doctor")
    .description("Check the setup and say how to fix anything that's wrong")
    .exitOverride()
    .action(async (_: unknown, command: Command) => {
      const rt = runtime(io, command);
      const checks = await runDoctor(rt);
      if (rt.opts.json) io.stdout(JSON.stringify({ ok: true, data: { checks } }, null, 2) + "\n");
      else {
        const s = rt.style;
        for (const c of checks) {
          const mark =
            c.status === "ok" ? s.green("✓") : c.status === "warn" ? s.yellow("!") : s.red("✗");
          io.stdout(`${mark} ${c.name}: ${c.detail}${c.fix ? `\n    → ${c.fix}` : ""}\n`);
        }
      }
      if (checks.some((c) => c.status === "fail")) throw quietExit(EXIT.error);
    });

  const skill = program
    .command("skill")
    .description(
      "The prepare-loop agent skill, for Claude Code, Codex, Cursor and other coding agents",
    );
  skill.exitOverride();
  const agentHelp = `just this coding agent: ${AGENT_NAMES.join(", ")}`;
  skill
    .command("install")
    .description(
      "Install or update the agent skill in every coding agent on this machine (or the one you name)",
    )
    .option("--agent <name>", agentHelp)
    .option("--project", "install into this project's folders, not your own")
    .option("--dir <path>", "install into <path>/prepare-loop (any other agent's skills folder)")
    .addHelpText(
      "after",
      "\nExamples:\n  $ prepareloop skill install                    # every agent it finds: Claude Code, Codex, Cursor…\n  $ prepareloop skill install --agent codex      # just Codex\n  $ prepareloop skill install --project          # this repository only\n  $ prepareloop skill install --dir ~/my-agent/skills",
    )
    .exitOverride()
    .action(
      async (options: { agent?: string; project?: boolean; dir?: string }, command: Command) => {
        const rt = runtime(io, command);
        const installed = [];
        for (const target of installTargets(io, options)) {
          const files = await installSkill(target.path);
          installed.push({ ...target, files: files.length });
        }
        if (rt.opts.json) {
          io.stdout(JSON.stringify({ ok: true, data: { installed } }, null, 2) + "\n");
        } else if (!rt.opts.quiet) {
          for (const t of installed) {
            const who = t.agent ? `${AGENTS[t.agent].label}: ` : "";
            io.stdout(`Installed the prepare-loop skill. ${who}${t.path}\n`);
          }
          if (!options.agent && !options.dir) {
            io.stdout(
              "Use another agent too? Install it, then run this again (or pass --agent <name>).\n",
            );
          }
        }
      },
    );
  skill
    .command("path")
    .description("Where the skill is (or would be) installed, and whether it's current")
    .option("--agent <name>", agentHelp)
    .option("--project", "the project location instead")
    .exitOverride()
    .action(async (options: { agent?: string; project?: boolean }, command: Command) => {
      const rt = runtime(io, command);
      const target = skillDir(io, options);
      const data = { path: target, state: await skillState(target) };
      if (rt.opts.json) io.stdout(JSON.stringify({ ok: true, data }, null, 2) + "\n");
      else io.stdout(`${target} (${data.state})\n`);
    });

  program
    .command("upgrade")
    .description("Update the CLI to the latest version on npm (and the installed skill with it)")
    .option("--check", "only say whether a newer version exists")
    .exitOverride()
    .action(async (options: { check?: boolean }, command: Command) => {
      const rt = runtime(io, command);
      const latest = await latestVersion(io, 10_000);
      if (!latest)
        throw new CliError("unreachable", "Couldn't reach the npm registry to check for updates");
      const newer = isNewer(latest, CLI_VERSION);
      const report = (data: Record<string, unknown>, text: string) => {
        if (rt.opts.json) io.stdout(JSON.stringify({ ok: true, data }, null, 2) + "\n");
        else if (!rt.opts.quiet) io.stdout(text + "\n");
      };
      if (!newer || options.check) {
        report(
          { current: CLI_VERSION, latest, updateAvailable: newer, upgraded: false },
          newer
            ? `prepareloop ${latest} is available (you have ${CLI_VERSION}).`
            : `prepareloop ${CLI_VERSION} is up to date.`,
        );
        return;
      }
      const code = await io.exec("npm", ["install", "--global", `${PACKAGE_NAME}@${latest}`]);
      if (code !== 0) {
        throw new CliError(
          "upgrade_failed",
          `npm install failed (exit ${code}). Try: npm install -g ${PACKAGE_NAME}@latest`,
        );
      }
      // The new version carries its own copy of the skill; refresh every installed one.
      const installed = await installedSkills(io);
      for (const { agent } of installed) {
        await io.exec(
          "prepareloop",
          agent === "claude"
            ? ["skill", "install", "--quiet"]
            : ["skill", "install", "--agent", agent, "--quiet"],
        );
      }
      const skillInstalled = installed.length > 0;
      report(
        { current: latest, previous: CLI_VERSION, upgraded: true, skillUpdated: skillInstalled },
        `Upgraded prepareloop ${CLI_VERSION} → ${latest}${skillInstalled ? " and refreshed the agent skill" : ""}.`,
      );
    });

  const profile = program
    .command("profile")
    .description("Signed-in accounts (most people only ever have one)");
  profile.exitOverride();
  profile
    .command("list")
    .description("List the accounts you've signed in to")
    .exitOverride()
    .action((_: unknown, command: Command) => {
      const rt = runtime(io, command);
      const config = readConfig(io);
      const rows = Object.entries(config.profiles).map(([name, p]) => ({
        name,
        url: p.url,
        default: name === config.defaultProfile ? "yes" : "",
        signedIn: resolveTarget(io, { profile: name }).credential ? "yes" : "no",
      }));
      if (rt.opts.json) io.stdout(JSON.stringify({ ok: true, data: rows }, null, 2) + "\n");
      else io.stdout(table(rows, undefined, rt.style) + "\n");
    });
  profile
    .command("use")
    .description("Switch to another account you've signed in to")
    .argument("<account>")
    .exitOverride()
    .action((name: string, _: unknown, command: Command) => {
      const rt = runtime(io, command);
      const config = readConfig(io);
      if (!config.profiles[name]) {
        throw new CliError(
          "not_found",
          `Not signed in as "${name}". Sign in with \`prepareloop login\`; \`prepareloop profile list\` shows your accounts.`,
        );
      }
      config.defaultProfile = name;
      writeConfig(io, config);
      if (rt.opts.json)
        io.stdout(JSON.stringify({ ok: true, data: { defaultProfile: name } }, null, 2) + "\n");
      else if (!rt.opts.quiet) io.stdout(`Now using ${name}.\n`);
    });
}

/** A failure that has already been explained on stdout. */
function quietExit(code: number) {
  const e = new CliError("status", "");
  Object.defineProperty(e, "exitCode", { value: code });
  Object.defineProperty(e, "silent", { value: true });
  return e;
}

async function deviceLogin(rt: Runtime, url: string, openBrowser: boolean): Promise<DeviceToken> {
  const { io } = rt;
  const start = (
    await apiRequest(io, { url }, "auth/device", { body: { clientName: io.hostname() } })
  ).data as DeviceStart;
  io.stderr(
    `To sign in, open ${start.verificationUriComplete}\nand check the code matches: ${rt.style.bold(start.userCode)}\n`,
  );
  if (openBrowser) io.openBrowser(start.verificationUriComplete);
  io.stderr("Waiting for approval…\n");
  let interval = start.interval * 1000;
  const deadline = Date.now() + start.expiresIn * 1000;
  while (Date.now() < deadline) {
    await io.sleep(interval);
    try {
      return (
        await apiRequest(io, { url }, "auth/device/token", {
          body: { deviceCode: start.deviceCode },
        })
      ).data as DeviceToken;
    } catch (error) {
      if (!(error instanceof CliError)) throw error;
      if (error.code === "authorization_pending") continue;
      if (error.code === "slow_down") {
        interval += 2000;
        continue;
      }
      if (error.code === "access_denied")
        throw new CliError("access_denied", "Login was denied in the browser");
      throw error;
    }
  }
  throw new CliError(
    "expired_token",
    "The login code expired before it was approved; run `prepareloop login` again",
  );
}

type Status = {
  profile: string | null;
  url: string;
  reachable: boolean;
  appContract: number | null;
  cliContract: number;
  cliVersion: string;
  signedIn: boolean;
  email: string | null;
  access: "read" | "write" | null;
  onboarded: boolean | null;
  expiresAt: string | null;
  tokenSource: Target["tokenSource"];
};

async function checkStatus(rt: Runtime): Promise<Status> {
  const { io, target } = rt;
  const status: Status = {
    profile: target.profile,
    url: target.url,
    reachable: false,
    appContract: null,
    cliContract: CONTRACT_VERSION,
    cliVersion: CLI_VERSION,
    signedIn: false,
    email: null,
    access: null,
    onboarded: null,
    expiresAt: target.credential?.expiresAt || null,
    tokenSource: target.tokenSource,
  };
  if (!target.url) return status;
  try {
    const manifest = await apiRequest(io, { url: target.url }, "manifest", { method: "GET" });
    status.reachable = true;
    status.appContract = manifest.contract ?? (manifest.data as { contract: number }).contract;
  } catch {
    return status;
  }
  if (!target.token) return status;
  try {
    const me = (await callOperation(io, { url: target.url, token: target.token }, "me", {})) as {
      user: { email: string | null };
      onboarded: boolean;
      token: { access: "read" | "write" };
    };
    status.signedIn = true;
    status.email = me.user.email;
    status.access = me.token.access;
    status.onboarded = me.onboarded;
  } catch (error) {
    if (!(error instanceof CliError) || error.code !== "unauthorized") throw error;
  }
  return status;
}

export type Check = { name: string; status: "ok" | "warn" | "fail"; detail: string; fix?: string };

async function runDoctor(rt: Runtime): Promise<Check[]> {
  const { io } = rt;
  const checks: Check[] = [];
  const major = Number(process.versions.node.split(".")[0]);
  checks.push(
    major >= 22
      ? { name: "Node.js", status: "ok", detail: process.versions.node }
      : {
          name: "Node.js",
          status: "fail",
          detail: process.versions.node,
          fix: "Install Node.js 22 or later",
        },
  );
  checks.push(
    credentialsTooOpen(io)
      ? {
          name: "Credentials file",
          status: "fail",
          detail: `${credentialsFile(io)} is readable by other users`,
          fix: `chmod 600 ${credentialsFile(io)}`,
        }
      : { name: "Credentials file", status: "ok", detail: "private" },
  );
  const skills = await installedSkills(io);
  const outdated = skills.filter((k) => k.state === "outdated");
  checks.push(
    skills.length === 0
      ? {
          name: "Agent skill",
          status: "warn",
          detail: "not installed",
          fix: "prepareloop skill install (add --agent codex, cursor… for other agents)",
        }
      : outdated.length > 0
        ? {
            name: "Agent skill",
            status: "warn",
            detail: `older than this CLI for ${outdated.map((k) => AGENTS[k.agent].label).join(", ")}`,
            fix: outdated
              .map((k) =>
                k.agent === "claude"
                  ? "prepareloop skill install"
                  : `prepareloop skill install --agent ${k.agent}`,
              )
              .join("; "),
          }
        : {
            name: "Agent skill",
            status: "ok",
            detail: skills.map((k) => `${AGENTS[k.agent].label}: ${k.path}`).join(", "),
          },
  );
  const status = await checkStatus(rt);
  checks.push(
    status.reachable
      ? { name: "App", status: "ok", detail: `${status.url} is reachable` }
      : {
          name: "App",
          status: "fail",
          detail: `can't reach ${status.url}`,
          fix:
            status.url === defaultUrl(rt.io)
              ? "Check your internet connection, then try again"
              : "Start the app (npm run dev / docker compose up) or fix the URL",
        },
  );
  if (status.reachable) {
    const compat = status.appContract === status.cliContract;
    checks.push(
      compat
        ? { name: "Versions", status: "ok", detail: `contract ${status.cliContract}` }
        : {
            name: "Versions",
            status: "warn",
            detail: `app contract ${status.appContract}, CLI contract ${status.cliContract}`,
            fix:
              (status.appContract ?? 0) > status.cliContract
                ? "Upgrade the CLI: prepareloop upgrade"
                : "Update the app to the latest version",
          },
    );
    checks.push(
      status.signedIn
        ? {
            name: "Account",
            status: "ok",
            detail: `${status.email} (${status.access === "write" ? "read + write" : "read only"})`,
          }
        : { name: "Account", status: "fail", detail: "not signed in", fix: "prepareloop login" },
    );
    if (status.signedIn && status.onboarded === false) {
      checks.push({
        name: "Onboarding",
        status: "fail",
        detail: "not finished",
        fix: "Open the app in a browser and finish onboarding",
      });
    }
    if (status.expiresAt) {
      const days = Math.floor((Date.parse(status.expiresAt) - Date.now()) / 86_400_000);
      if (days < 14) {
        checks.push({
          name: "Token expiry",
          status: "warn",
          detail: `expires in ${days} days`,
          fix: "prepareloop login",
        });
      }
    }
  }
  return checks;
}
