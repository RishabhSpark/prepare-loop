import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * The id of the signed-in user, or a redirect to the sign-in page.
 * This is the only way server code should learn who the current user is.
 */
export async function requireUserId(): Promise<string> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) redirect("/signin");
  return id;
}

export async function currentUser() {
  const session = await auth();
  return session?.user ?? null;
}
