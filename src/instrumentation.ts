import type { Instrumentation } from "next";
import { formatRequestError } from "@/lib/request-error";

/** Logs every unhandled server error as one JSON line (see lib/request-error.ts). */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  console.error(formatRequestError(error, request, context));
};
