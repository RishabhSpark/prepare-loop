import "server-only";
import type { z } from "zod";
import {
  findOperation,
  type OperationByName,
  type OperationName,
  type OutputOf,
} from "@/api/contract";
import { getDb } from "@/db/client";
import { createContext } from "./context";
import { HANDLERS } from "./handlers";

/**
 * Runs an operation as a signed-in web user — the same handler the API and CLI use, so
 * the web app and the CLI can't drift apart. Server actions call this after checking the
 * session with `requireUserId()`. (The UI asks its own confirmation for deletes.) The
 * result goes through JSON, so the web sees exactly what the API would return.
 */
export async function runAs<N extends OperationName>(
  userId: string,
  name: N,
  input: z.input<OperationByName<N>["input"]>,
): Promise<OutputOf<OperationByName<N>>> {
  const operation = findOperation(name)!;
  const parsed = operation.input.parse(input);
  const ctx = createContext(await getDb(), { userId, tokenId: "web", access: "write" });
  const handler = HANDLERS[name] as unknown as (c: typeof ctx, i: unknown) => Promise<unknown>;
  const result = await handler(ctx, parsed);
  return (result === undefined ? result : JSON.parse(JSON.stringify(result))) as OutputOf<
    OperationByName<N>
  >;
}
