import Link from "next/link";
import { ActionButton } from "@/components/lists/action-button";
import { ListProgressBar } from "@/components/lists/list-progress";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getDb } from "@/db/client";
import { browseLists, followedLists, type ListSummary } from "@/db/repos/lists";
import { requireUserId } from "@/lib/session";
import { followListAction } from "./actions";
import { NewListButton } from "./list-form";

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

export default async function ListsPage(props: PageProps<"/lists">) {
  const userId = await requireUserId();
  const { q } = await props.searchParams;
  const search = typeof q === "string" ? q : "";
  const db = await getDb();
  const [following, all] = await Promise.all([
    followedLists(db, userId),
    browseLists(db, userId, search),
  ]);
  // While searching, every match shows in Browse; otherwise my own lists get their own section.
  const mine = search ? [] : all.filter((l) => l.userId === userId);
  const others = search ? all : all.filter((l) => l.userId !== userId);

  return (
    <>
      <PageHeader
        title="Lists"
        description="Follow proven lists, track your progress on each, and find lists others have published."
        actions={<NewListButton />}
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

        {mine.length > 0 && (
          <section aria-labelledby="mine-heading" className="flex flex-col gap-3">
            <h2 id="mine-heading" className="text-sm font-medium">
              Created by you
            </h2>
            <ListRows lists={mine} />
          </section>
        )}

        <section aria-labelledby="browse-heading" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="browse-heading" className="text-sm font-medium">
              Browse
            </h2>
            <form role="search" className="w-full sm:w-64">
              <Input
                type="search"
                name="q"
                defaultValue={search}
                placeholder="Search lists"
                aria-label="Search lists"
              />
            </form>
          </div>
          {others.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {search ? "No lists match that search." : "No other lists yet."}
            </p>
          ) : (
            <ListRows lists={others} />
          )}
        </section>
      </div>
    </>
  );
}

function ListRows({ lists }: { lists: ListSummary[] }) {
  return (
    <ul className="flex flex-col divide-y rounded-lg border">
      {lists.map((l) => (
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
            <ActionButton action={followListAction.bind(null, l.id)} label={`Follow ${l.title}`}>
              Follow
            </ActionButton>
          )}
        </li>
      ))}
    </ul>
  );
}
