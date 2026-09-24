import "server-only";
import type { Db } from "@/db/client";
import type { PlannerExtras } from "@/db/repos/plans";

/** Planner data contributed by other features (behavioral stories arrive in a later phase). */
export function plannerExtras(db: Db, userId: string): PlannerExtras {
  void db;
  void userId;
  return {};
}
