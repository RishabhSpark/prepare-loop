import "server-only";
import type { OperationName } from "@/api/contract";
import { coreHandlers } from "./core";
import type { HandlerMap } from "./types";

/** Every operation in the contract has exactly one handler (checked by the type below). */
export const HANDLERS = {
  ...coreHandlers,
} satisfies HandlerMap<OperationName>;
