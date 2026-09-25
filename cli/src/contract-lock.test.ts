import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeLock, LOCK_FILE, type ContractLock } from "./contract-lock";

describe("contract lock", () => {
  const locked = JSON.parse(readFileSync(LOCK_FILE, "utf8")) as ContractLock;
  const current = computeLock();

  it("bumps CONTRACT_VERSION whenever an operation is added, removed or changes its input", () => {
    if (current.operations !== locked.operations) {
      expect(
        current.contract,
        "Operations changed: bump CONTRACT_VERSION in src/api/contract/index.ts, then run `npm run cli:docs`",
      ).toBeGreaterThan(locked.contract);
    }
  });

  it("is up to date (run `npm run cli:docs`)", () => {
    expect(current).toEqual(locked);
  });
});
