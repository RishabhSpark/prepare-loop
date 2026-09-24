import * as core from "./core";
import type { Operation } from "./define";

export * from "./define";

/**
 * Bumped whenever an operation is added, removed or changes its input. The app reports
 * it on every response; the CLI compares it with the version it was built for.
 */
export const CONTRACT_VERSION = 1;

export const OPERATIONS = [
  core.me,
  core.today,
  core.logout,
  core.listTokens,
  core.revokeToken,
] as const;

export type AnyOperation = (typeof OPERATIONS)[number];
export type OperationName = AnyOperation["name"];
export type OperationByName<N extends OperationName> = Extract<AnyOperation, { name: N }>;

const BY_NAME = new Map<string, Operation>(OPERATIONS.map((o) => [o.name, o as Operation]));

export function findOperation(name: string): Operation | undefined {
  return BY_NAME.get(name);
}
