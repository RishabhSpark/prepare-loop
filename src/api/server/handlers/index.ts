import "server-only";
import type { OperationName } from "@/api/contract";
import { coreHandlers } from "./core";
import { dsaReadHandlers } from "./dsa";
import { dsaWriteHandlers } from "./dsa-writes";
import { feedbackHandlers } from "./feedback";
import { insightReadHandlers } from "./insight";
import { insightWriteHandlers } from "./insight-writes";
import { jobsReadHandlers } from "./jobs";
import { jobsWriteHandlers } from "./jobs-writes";
import { releaseHandlers } from "./releases";
import { sdReadHandlers } from "./sd";
import { sdWriteHandlers } from "./sd-writes";
import type { HandlerMap } from "./types";

/** Every operation in the contract has exactly one handler (checked by the type below). */
export const HANDLERS = {
  ...coreHandlers,
  ...dsaReadHandlers,
  ...dsaWriteHandlers,
  ...sdReadHandlers,
  ...sdWriteHandlers,
  ...jobsReadHandlers,
  ...jobsWriteHandlers,
  ...insightReadHandlers,
  ...insightWriteHandlers,
  ...releaseHandlers,
  ...feedbackHandlers,
} satisfies HandlerMap<OperationName>;
