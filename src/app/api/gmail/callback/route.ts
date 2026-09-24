import { cookies } from "next/headers";
import { auth } from "@/auth";
import { getDb } from "@/db/client";
import { saveGmailConnection } from "@/db/repos/gmail";
import { appOrigin } from "@/lib/app-url";
import { GmailClient } from "@/server/gmail";
import { GoogleAuthError, exchangeCode, googleClient } from "@/server/google";
import { GMAIL_STATE_COOKIE } from "@/lib/gmail-state";

/** Google redirects here after the user approves (or denies) read-only Gmail access. */
export async function GET(request: Request) {
  const origin = appOrigin(request);
  const back = (status: string) => Response.redirect(`${origin}/inbox?gmail=${status}`);
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.redirect(`${origin}/signin`);

  const url = new URL(request.url);
  const jar = await cookies();
  const expected = jar.get(GMAIL_STATE_COOKIE)?.value;
  jar.delete({ name: GMAIL_STATE_COOKIE, path: "/api/gmail" });
  if (url.searchParams.get("error")) return back("denied");
  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected)
    return back("invalid_state");

  const client = googleClient();
  if (!client) return back("not_configured");
  try {
    const tokens = await exchangeCode(fetch, client, code, `${origin}/api/gmail/callback`);
    const googleEmail = await new GmailClient(async () => tokens.accessToken).profileEmail();
    await saveGmailConnection(await getDb(), userId, { googleEmail, ...tokens });
    return back("connected");
  } catch (error) {
    if (error instanceof GoogleAuthError) return back("failed");
    throw error;
  }
}
