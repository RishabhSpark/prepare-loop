import "server-only";
import { ZodError } from "zod";
import { ApiError } from "@/api/server/errors";
import { NotFoundError, ValidationError } from "@/db/repos/errors";
import { firstIssue, type ActionState } from "./forms";

/** Runs a mutation and turns expected failures into a user-facing `ActionState`. */
export async function toActionState(fn: () => unknown, message?: string): Promise<ActionState> {
  try {
    await fn();
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ZodError) return { error: firstIssue(error) };
    if (error instanceof ValidationError || error instanceof NotFoundError) {
      return { error: error.message };
    }
    if (error instanceof ApiError && error.code !== "internal") return { error: error.message };
    throw error;
  }
}

/**
 * Runs an operation for a server action and turns its result into an `ActionState`,
 * using the operation's own message unless `message` overrides it.
 */
export async function fromOperation<T extends { message: string }>(
  fn: () => Promise<T>,
  message?: string,
): Promise<ActionState> {
  let result: T | undefined;
  const state = await toActionState(async () => {
    result = await fn();
  });
  if (!state?.ok) return state;
  return { ok: true, message: message ?? result!.message };
}
