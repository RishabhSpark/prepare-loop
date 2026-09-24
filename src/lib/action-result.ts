import "server-only";
import { ZodError } from "zod";
import { NotFoundError, ValidationError } from "@/db/repos/errors";
import { firstIssue, type ActionState } from "./forms";

/** Runs a mutation and turns expected failures into a user-facing `ActionState`. */
export function toActionState(fn: () => void, message?: string): ActionState {
  try {
    fn();
    return { ok: true, message };
  } catch (error) {
    if (error instanceof ZodError) return { error: firstIssue(error) };
    if (error instanceof ValidationError || error instanceof NotFoundError) {
      return { error: error.message };
    }
    throw error;
  }
}
