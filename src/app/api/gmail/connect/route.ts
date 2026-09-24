import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { appOrigin } from "@/lib/app-url";
import { hasEncryptionKey } from "@/lib/crypto";
import { gmailConsentUrl, googleClient } from "@/server/google";

import { GMAIL_STATE_COOKIE } from "@/lib/gmail-state";

/** Starts the separate, read-only Gmail consent flow. */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.redirect(new URL("/signin", request.url));
  const client = googleClient();
  const origin = appOrigin(request);
  if (!client || !hasEncryptionKey()) {
    return Response.redirect(`${origin}/inbox?gmail=not_configured`);
  }
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set(GMAIL_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    maxAge: 600,
    path: "/api/gmail",
  });
  return Response.redirect(gmailConsentUrl(client, `${origin}/api/gmail/callback`, state));
}
