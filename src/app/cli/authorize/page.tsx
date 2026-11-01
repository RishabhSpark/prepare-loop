import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getDb } from "@/db/client";
import { findPendingDevice, normalizeUserCode } from "@/db/repos/api-tokens";
import { decideDeviceAction } from "./actions";

export const metadata = { title: "Authorize the CLI" };

function Shell({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        {children && <CardContent className="flex flex-col gap-4">{children}</CardContent>}
      </Card>
    </main>
  );
}

export default async function AuthorizeCliPage(props: PageProps<"/cli/authorize">) {
  const { code, done } = await props.searchParams;
  const rawCode = typeof code === "string" ? code : "";
  const session = await auth();
  if (!session?.user?.id) {
    const back = rawCode ? `/cli/authorize?code=${encodeURIComponent(rawCode)}` : "/cli/authorize";
    redirect(`/signin?next=${encodeURIComponent(back)}`);
  }

  if (done === "approved") {
    return (
      <Shell
        title="CLI authorized"
        description="You can close this tab and return to your terminal."
      />
    );
  }
  if (done === "denied") {
    return (
      <Shell
        title="Request denied"
        description="The CLI didn't get access. You can close this tab."
      />
    );
  }

  const pending = rawCode ? await findPendingDevice(await getDb(), rawCode) : null;
  if (!pending) {
    return (
      <Shell
        title="Authorize the Prepare Loop CLI"
        description={
          rawCode
            ? "That code is unknown or has expired. Run `prepareloop login` again and enter the new code."
            : "Enter the code shown by `prepareloop login`."
        }
      >
        <form method="get" className="flex gap-2">
          <Input
            name="code"
            aria-label="Code"
            placeholder="ABCD-EFGH"
            defaultValue={normalizeUserCode(rawCode) ?? ""}
            autoComplete="off"
            className="font-mono uppercase"
            required
          />
          <Button type="submit">Continue</Button>
        </form>
      </Shell>
    );
  }

  return (
    <Shell
      title="Authorize the Prepare Loop CLI"
      description={
        <>
          <strong>{pending.clientName}</strong> wants to use Prepare Loop as{" "}
          <strong>{session.user.email ?? session.user.name}</strong>. Only approve if you just ran{" "}
          <code>prepareloop login</code> and your terminal shows this code.
        </>
      }
    >
      <p className="bg-muted rounded-lg py-3 text-center font-mono text-2xl tracking-widest">
        {pending.userCode}
      </p>
      <form action={decideDeviceAction} className="flex flex-col gap-4">
        <input type="hidden" name="code" value={pending.userCode} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Access</legend>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="access" value="write" defaultChecked className="mt-1" />
            <span>
              <strong>Read and change</strong> — view, add, update and delete your data
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="access" value="read" className="mt-1" />
            <span>
              <strong>Read only</strong> — view your data, change nothing
            </span>
          </label>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tokenName">Token name</Label>
          <Input
            id="tokenName"
            name="tokenName"
            defaultValue={`CLI on ${pending.clientName}`}
            maxLength={80}
          />
        </div>
        <p className="text-muted-foreground text-xs">
          The token lasts 90 days. You can revoke it any time in Settings → CLI access.
        </p>
        <div className="flex gap-2">
          <Button type="submit" name="decision" value="approve" className="flex-1">
            Approve
          </Button>
          <Button type="submit" name="decision" value="deny" variant="outline" className="flex-1">
            Deny
          </Button>
        </div>
      </form>
    </Shell>
  );
}
