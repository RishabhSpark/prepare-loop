import Link from "next/link";
import { ActionButton } from "@/components/lists/action-button";
import { ListProgressBar } from "@/components/lists/list-progress";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { browseLists, followedLists, type ListSummary } from "@/db/repos/lists";
import { requireUserId } from "@/lib/session";
import { followListAction } from "./actions";

export const metadata = { title: "Lists" };

function Byline({ list }: { list: ListSummary }) {
  const author = list.systemKey ? "Built-in" : (list.ownerName ?? "Someone");
  return (
    <p className="text-muted-foreground text-xs">
      {author} · {list.itemCount} question{list.itemCount === 1 ? "" : "s"} · {list.followerCount}{" "}
      follower{list.followerCount === 1 ? "" : "s"}
      {list.visibility === "private" && " · Private"}
    </p>
  );
}

export default async function ListsPage() {
  const userId = await requireUserId();
  const db = await getDb();
  const [following, all] = await Promise.all([followedLists(db, userId), browseLists(db, userId)]);

  return (
    <>
      <PageHeader
        title="Lists"
        description="Follow proven lists, track your progress on each, and find lists others have published."
      />
      <div className="flex flex-col gap-8">
        <section aria-labelledby="following-heading" className="flex flex-col gap-3">
          <h2 id="following-heading" className="text-sm font-medium">
            Following
          </h2>
          {following.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              You aren&apos;t following any list yet. Follow one below: its questions join your
              backlog, and your progress shows up here.
            </p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {following.map((l) => (
                <li key={l.id}>
                  <Card className="h-full py-4">
                    <CardContent className="flex flex-col gap-3 px-4">
                      <Link href={`/lists/${l.id}`} className="font-medium hover:underline">
                        {l.title}
                      </Link>
                      <ListProgressBar progress={l.progress} />
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="browse-heading" className="flex flex-col gap-3">
          <h2 id="browse-heading" className="text-sm font-medium">
            Browse
          </h2>
          <ul className="flex flex-col divide-y rounded-lg border">
            {all.map((l) => (
              <li key={l.id} className="flex items-center gap-4 p-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/lists/${l.id}`} className="text-sm font-medium hover:underline">
                    {l.title}
                  </Link>
                  {l.description && (
                    <p className="text-muted-foreground truncate text-xs">{l.description}</p>
                  )}
                  <Byline list={l} />
                </div>
                {l.following ? (
                  <span className="text-muted-foreground text-xs">Following</span>
                ) : (
                  <ActionButton
                    action={followListAction.bind(null, l.id)}
                    label={`Follow ${l.title}`}
                  >
                    Follow
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
