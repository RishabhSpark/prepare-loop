import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { OPERATIONS } from "@/api/contract";
import { HANDLERS } from "./handlers";

/**
 * One code path: every server action and API route runs the same operation handlers the
 * CLI uses (through `runAs` or the /api/v1 dispatcher), so a feature added to the web app
 * without an operation fails here. The few exceptions are browser-only by design.
 */
const ALLOWED: Record<string, string> = {
  "src/app/onboarding/actions.ts#completeOnboardingAction":
    "First-run onboarding happens in the browser; the CLI requires a finished account.",
  "src/app/(app)/settings/cli-access-actions.ts#createTokenAction":
    "Creating a token needs a signed-in browser session (the CLI gets tokens by device login).",
  "src/app/cli/authorize/actions.ts#decideDeviceAction":
    "Approving a CLI login is the browser half of the device flow.",
  "src/app/(app)/settings/delete-account-actions.ts#deleteAccountAction":
    "Deleting an account is browser-only by design: API tokens and agents must never be able to do it.",
  "src/app/(app)/admin/feedback/actions.ts#updateFeedbackAction":
    "Answering feedback is an operator tool (ADMIN_EMAILS), browser-only by design.",
  "src/app/signin/page.tsx#(inline)": "Sign-in with Google or GitHub is browser OAuth.",
  "src/app/api/auth/[...nextauth]/route.ts": "Auth.js sign-in routes.",
  "src/app/api/health/route.ts": "Uptime probe for the host; returns no user data.",
};

const ROOT = process.cwd();

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const rel = (p: string) => path.relative(ROOT, p).split(path.sep).join("/");
const source = (file: string) =>
  ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );

/** Exported functions of a "use server" file, with whether their body runs an operation. */
function serverActions(file: string): { name: string; usesOperation: boolean }[] {
  const sf = source(file);
  const out: { name: string; usesOperation: boolean }[] = [];
  const isUseServer = /^\s*["']use server["']/.test(sf.text);
  sf.forEachChild((node) => {
    if (
      isUseServer &&
      ts.isFunctionDeclaration(node) &&
      node.name &&
      node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      out.push({ name: node.name.text, usesOperation: /\brunAs\(/.test(node.getText(sf)) });
    }
  });
  // Inline server actions (`"use server"` inside a function body), e.g. on the sign-in page.
  if (!isUseServer && /["']use server["']/.test(sf.text))
    out.push({ name: "(inline)", usesOperation: false });
  return out;
}

describe("one code path for the web app and the CLI", () => {
  const files = walk(path.join(ROOT, "src/app")).filter(
    (f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".test.ts"),
  );

  it("every server action runs an operation (or is browser-only by design)", () => {
    const offenders: string[] = [];
    for (const file of files) {
      for (const action of serverActions(file)) {
        const key = `${rel(file)}#${action.name}`;
        if (!action.usesOperation && !(key in ALLOWED)) offenders.push(key);
      }
    }
    expect(offenders, "Add an operation (src/api/contract) and call it with runAs()").toEqual([]);
  });

  it("every API route runs operations (or is browser-only by design)", () => {
    const offenders = files
      .filter((f) => f.endsWith(`${path.sep}route.ts`))
      .filter((f) => !/\b(runAs|handleApi)\(/.test(readFileSync(f, "utf8")))
      .map(rel)
      .filter((f) => !(f in ALLOWED));
    expect(offenders).toEqual([]);
  });

  it("keeps the allowlist honest (every entry still exists)", () => {
    for (const key of Object.keys(ALLOWED)) {
      const [file, name] = key.split("#") as [string, string | undefined];
      const abs = path.join(ROOT, file);
      expect(files.includes(abs), `${file} no longer exists`).toBe(true);
      if (name)
        expect(
          serverActions(abs).map((a) => a.name),
          key,
        ).toContain(name);
    }
  });

  it("every operation has a handler and a CLI command", () => {
    for (const op of OPERATIONS) {
      expect(HANDLERS[op.name as keyof typeof HANDLERS], op.name).toBeTypeOf("function");
      expect(op.cli.command.length, op.name).toBeGreaterThan(0);
    }
    const commands = OPERATIONS.map((o) => o.cli.command.join(" "));
    expect(new Set(commands).size, "two operations share a CLI command").toBe(commands.length);
  });
});
