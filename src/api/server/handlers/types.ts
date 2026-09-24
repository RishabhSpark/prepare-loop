import type { z } from "zod";
import type { OperationByName, OperationName } from "@/api/contract";
import type { OpContext } from "../context";

type ResultOf<N extends OperationName> =
  OperationByName<N> extends { readonly __output?: infer R } ? R : never;

/**
 * A handler gets the verified context and the parsed input. Its result is checked against
 * the operation's declared output: dates may be `Date` (they serialise to ISO strings).
 */
export type Handler<N extends OperationName> = (
  ctx: OpContext,
  input: z.output<OperationByName<N>["input"]>,
) => Promise<Serialisable<Exclude<ResultOf<N>, undefined>>>;

/** A value that serialises to T: ISO strings may be Dates on the server side. */
type Serialisable<T> = T extends string
  ? T | (string extends T ? Date : never)
  : T extends (infer U)[]
    ? Serialisable<U>[]
    : T extends object
      ? { [K in keyof T]: Serialisable<T[K]> }
      : T;

export type HandlerMap<N extends OperationName> = { [K in N]: Handler<K> };
