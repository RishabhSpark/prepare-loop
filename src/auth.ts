import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getDb } from "@/db/client";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";
import { withoutProviderTokens } from "@/lib/auth-adapter";
import { recordSignInError } from "@/lib/sign-in-problem";

// Always show the provider's account chooser, so signing in never silently reuses whichever
// account the browser is logged in to.
const chooseAccount = { authorization: { params: { prompt: "select_account" } } };

/** Providers whose credentials are present in the environment. */
export function configuredProviders() {
  return [
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? { id: "google", name: "Google" }
      : null,
    process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET
      ? { id: "github", name: "GitHub" }
      : null,
  ].filter((p) => p !== null);
}

// Lazy config so the database is only opened when auth is first used, not at build time.
export const { handlers, auth, signIn, signOut } = NextAuth(async () => ({
  adapter: withoutProviderTokens(
    DrizzleAdapter(await getDb(), {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
    }),
  ),
  providers: [Google(chooseAccount), GitHub(chooseAccount)],
  session: { strategy: "database" },
  // Build URLs from the request's host when AUTH_URL isn't set (`npm start`, `docker run`).
  // Safe: providers only redirect back to callback URLs registered with them.
  trustHost: true,
  logger: {
    error(error) {
      recordSignInError(error);
      console.error("[auth][error]", error);
    },
  },
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
}));
