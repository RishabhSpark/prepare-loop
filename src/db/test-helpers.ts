import type { Db } from "./client";
import { users } from "./schema";

export function createUser(db: Db, email = `${crypto.randomUUID()}@example.com`): string {
  return db.insert(users).values({ email }).returning({ id: users.id }).get().id;
}
