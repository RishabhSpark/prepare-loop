import type { Db } from "./client";
import { users } from "./schema";

export async function createUser(
  db: Db,
  email = `${crypto.randomUUID()}@example.com`,
): Promise<string> {
  return (await db.insert(users).values({ email }).returning({ id: users.id }))[0].id;
}
