import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { listReleaseNotes, type ReleaseNote } from "@/db/repos/release-notes";
import { requireUserId } from "@/lib/session";

export const metadata = { title: "Release notes" };

const SECTIONS: { key: "new" | "improved" | "fixed" | "knownIssues"; label: string }[] = [
  { key: "new", label: "New" },
  { key: "improved", label: "Improved" },
  { key: "fixed", label: "Fixed" },
  { key: "knownIssues", label: "Known issues" },
];

function Release({ release, current }: { release: ReleaseNote; current: boolean }) {
  return (
    <Card id={`v${release.version}`}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          v{release.version}
          {current && <Badge>You&apos;re on this version</Badge>}
          <span className="text-muted-foreground text-sm font-normal">{release.releasedOn}</span>
        </CardTitle>
        <CardDescription>
          <span className="text-foreground font-medium">{release.title}</span>
          {release.summary && <> &mdash; {release.summary}</>}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {SECTIONS.filter((s) => release[s.key].length > 0).map((s) => (
          <section key={s.key} aria-label={s.label}>
            <h3 className="mb-1 text-sm font-semibold">{s.label}</h3>
            <ul className="ml-5 flex list-disc flex-col gap-1 text-sm">
              {release[s.key].map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

export default async function ReleasesPage() {
  await requireUserId();
  const releases = await listReleaseNotes(await getDb());
  const running = process.env.NEXT_PUBLIC_APP_VERSION;

  return (
    <>
      <PageHeader
        title="Release notes"
        description="What's new, improved and fixed in each version, and what we know isn't right yet."
      />
      {releases.length === 0 ? (
        <p className="text-muted-foreground text-sm">No release notes yet.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {releases.map((r) => (
            <Release key={r.version} release={r} current={r.version === running} />
          ))}
        </div>
      )}
    </>
  );
}
