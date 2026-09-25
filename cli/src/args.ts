import { readFileSync } from "node:fs";
import type { z } from "zod";
import { CliError } from "./errors";
import type { Io } from "./io";

/** How a contract input field shows up on the command line. */
export type Field = {
  name: string;
  flag: string;
  kind: "string" | "number" | "boolean" | "enum" | "array" | "other";
  required: boolean;
  description: string;
  choices?: readonly string[];
  longText: boolean;
  date: boolean;
};

type Def = {
  type: string;
  innerType?: z.ZodType;
  element?: z.ZodType;
  entries?: Record<string, string>;
};
const defOf = (s: z.ZodType) => (s as unknown as { _zod: { def: Def } })._zod.def;
const metaOf = (s: z.ZodType) => (s.meta() ?? {}) as { longText?: boolean; date?: boolean };

export const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function describeField(name: string, schema: z.ZodType): Field {
  let s = schema;
  let required = true;
  let description = s.description ?? "";
  let longText = !!metaOf(s).longText;
  let date = !!metaOf(s).date;
  for (;;) {
    const def = defOf(s);
    if (def.type === "optional" || def.type === "default" || def.type === "nullable") {
      if (def.type !== "nullable") required = false;
      s = def.innerType!;
      description ||= s.description ?? "";
      longText ||= !!metaOf(s).longText;
      date ||= !!metaOf(s).date;
      continue;
    }
    break;
  }
  const def = defOf(s);
  const kind: Field["kind"] =
    def.type === "string" || def.type === "number" || def.type === "boolean" || def.type === "array"
      ? def.type
      : def.type === "enum"
        ? "enum"
        : "other";
  return {
    name,
    flag: kebab(name),
    kind,
    required,
    description: description + (date ? " (YYYY-MM-DD, today, tomorrow, mon…sun, +3d)" : ""),
    choices: kind === "enum" ? Object.values(def.entries ?? {}) : undefined,
    longText,
    date,
  };
}

export function fieldsOf(input: z.ZodObject): Field[] {
  return Object.entries(input.shape).map(([name, schema]) =>
    describeField(name, schema as z.ZodType),
  );
}

/** Turns a raw command-line string into the value the API expects for this field. */
export async function convertValue(field: Field, raw: string, io: Io): Promise<unknown> {
  if (field.kind === "number") {
    const n = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(n)) {
      throw new CliError("usage", `--${field.flag} must be a number (got "${raw}")`);
    }
    return n;
  }
  if (field.kind === "boolean") {
    if (/^(true|yes|1)$/i.test(raw)) return true;
    if (/^(false|no|0)$/i.test(raw)) return false;
    throw new CliError("usage", `--${field.flag} must be true or false`);
  }
  if (field.kind === "other") {
    // Structured values (e.g. --task-durations '{"revision":20}') are passed as JSON.
    try {
      return JSON.parse(raw);
    } catch {
      throw new CliError("usage", `--${field.flag} must be JSON`);
    }
  }
  if (field.longText) {
    if (raw === "-") return io.readStdin();
    if (raw.startsWith("@") && raw.length > 1) {
      try {
        return readFileSync(raw.slice(1), "utf8");
      } catch {
        throw new CliError("usage", `Can't read ${raw.slice(1)} for --${field.flag}`);
      }
    }
  }
  return raw;
}
