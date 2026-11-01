import { z } from "zod";

/**
 * The API contract: every operation the CLI (and agents) can call. This folder is shared
 * with the CLI bundle, so it must not import server code at runtime — `import type` only.
 */

/**
 * - `read`: allowed for read-only tokens.
 * - `write`: needs a read + write token.
 * - `destructive`: needs a read + write token and `confirm: true` in the request.
 */
export type OperationAccess = "read" | "write" | "destructive";

export type CliSpec = {
  /** e.g. ["applications", "add"] → `prepareloop applications add`. */
  command: readonly string[];
  /** Input fields taken as positional arguments, in order; the rest become --flags. */
  positional?: readonly string[];
  examples?: readonly string[];
};

export type Operation<
  Name extends string = string,
  Input extends z.ZodObject = z.ZodObject,
  Output = unknown,
> = {
  name: Name;
  summary: string;
  description?: string;
  access: OperationAccess;
  /** Strict: unknown fields (including any attempt to pass a user id) are rejected. */
  input: Input;
  cli: CliSpec;
  /** Type-only: the JSON shape of the result. Never set at runtime. */
  readonly __output?: Output;
};

/** Values as they arrive over JSON: dates become ISO strings. */
export type Jsonify<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Jsonify<U>[]
    : T extends object
      ? { [K in keyof T]: Jsonify<T[K]> }
      : T;

/** `defineOperation<Result>()({...})` — the result type is given, everything else inferred. */
export function defineOperation<Output>() {
  return <const Name extends string, Input extends z.ZodObject>(
    def: Omit<Operation<Name, Input, Output>, "__output">,
  ) => def as Operation<Name, Input, Jsonify<Output>>;
}

export type InputOf<O> = O extends Operation<string, infer I, unknown> ? z.input<I> : never;
export type OutputOf<O> = O extends Operation<string, z.ZodObject, infer R> ? R : never;

/** Marks a text field whose CLI value may be `@file` (read a file) or `-` (read stdin). */
export function longText<T extends z.ZodType>(schema: T): T {
  return schema.meta({ longText: true });
}

/**
 * A date the user can type as `today`, `tomorrow`, `yesterday`, `mon`…`sun` (the next
 * one), `+3d` / `-2d` / `+1w`, or `YYYY-MM-DD`. Resolved on the server in the user's time
 * zone, so "today" always means the user's today. An empty string clears an optional date.
 */
export function dateInput() {
  return z
    .string()
    .trim()
    .regex(
      /^(|today|tomorrow|yesterday|mon|tue|wed|thu|fri|sat|sun|[+-]\d{1,4}[dw]|\d{4}-\d{2}-\d{2})$/i,
      "Use YYYY-MM-DD, today, tomorrow, yesterday, a weekday (mon…sun) or +3d / -1w",
    )
    .meta({ date: true });
}
