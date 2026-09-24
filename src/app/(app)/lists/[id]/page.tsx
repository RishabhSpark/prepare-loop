import { ArrowLeft, Copy, ExternalLink, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DifficultyBadge, StatusBadge } from "@/components/dsa/badges";
import { ActionButton } from "@/components/lists/action-button";
import { ListProgressBar } from "@/components/lists/list-progress";
import { PageHeader } from "@/components/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getDb } from "@/db/client";
import { NotFoundError } from "@/db/repos/errors";
import { getListDetail } from "@/db/repos/lists";
import { listProblems } from "@/db/repos/problems";
import { requireUserId } from "@/lib/session";
import {
  addListItemAction,
  copyListAction,
  followListAction,
  unfollowListAction,
  updateListAction,
} from "../actions";
import { EditListButton } from "../list-form";
import { AddQuestions, DeleteListButton, ItemControls } from "./owner-tools";

export const metadata = { title: "List" };

export default async function ListPage(props: PageProps<"/lists/[id]">) {
  const userId = await requireUserId();
  const { id } = await props.params;
  const db = await getDb();
  const detail = await getListDetail(db, userId, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const { list, progress, items } = detail;
  const isOwner = list.userId === userId;
  const author = list.systemKey
    ? "Built-in list"
    : isOwner
      ? "Your list"
      : `By ${list.ownerName ?? "someone"}`;
  const bank = isOwner
    ? (await listProblems(db, userId)).map((p) => ({
        id: p.id,
        title: p.title,
        topic: p.patterns[0]?.name ?? "",
      }))
    : [];

  return (
    <>
      <Link
        href="/lists"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> Lists
      </Link>
      <PageHeader
        title={list.title}
        description={list.description || undefined}
        actions={
          <>
            {isOwner ? (
              <>
                <EditListButton
                  action={updateListAction.bind(null, list.id)}
                  defaults={{
                    title: list.title,
                    description: list.description,
                    visibility: list.visibility,
                  }}
                />
                <DeleteListButton listId={list.id} title={list.title} />
              </>
            ) : (
              <ActionButton action={copyListAction.bind(null, list.id)} variant="ghost">
                <Copy /> Make a copy
              </ActionButton>
            )}
            {list.following ? (
              <ActionButton action={unfollowListAction.bind(null, list.id)} variant="ghost">
                Unfollow
              </ActionButton>
            ) : (
              <ActionButton action={followListAction.bind(null, list.id)} variant="default">
                Follow
              </ActionButton>
            )}
          </>
        }
      />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:max-w-md">
          <p className="text-muted-foreground text-xs">
            {author} · {list.followerCount} follower{list.followerCount === 1 ? "" : "s"}
            {" · "}
            {list.visibility === "private" ? "Private" : "Public"}
          </p>
          <ListProgressBar progress={progress} />
        </div>
        {isOwner && <AddQuestions listId={list.id} bank={bank} />}
        {items.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {isOwner ? "No questions yet. Add some above." : "This list is empty."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Question</TableHead>
                <TableHead>Difficulty</TableHead>
                <TableHead>Topic</TableHead>
                <TableHead>My status</TableHead>
                {isOwner && (
                  <TableHead className="text-right">
                    <span className="sr-only">Arrange</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, i) => (
                <TableRow key={item.id}>
                  <TableCell className="text-muted-foreground tabular-nums">{i + 1}</TableCell>
                  <TableCell className="max-w-80 font-medium">
                    <div className="flex items-center gap-1.5">
                      {item.problem ? (
                        <Link href={`/dsa/${item.problem.id}`} className="truncate hover:underline">
                          {item.title}
                        </Link>
                      ) : (
                        <span className="truncate">{item.title}</span>
                      )}
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          aria-label={`Open ${item.title} in a new tab`}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ExternalLink className="size-3.5" />
                        </a>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <DifficultyBadge difficulty={item.difficulty} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{item.topic}</TableCell>
                  <TableCell>
                    {item.problem ? (
                      <StatusBadge status={item.problem.status} />
                    ) : (
                      <ActionButton
                        action={addListItemAction.bind(null, item.id)}
                        variant="ghost"
                        label={`Add ${item.title} to my backlog`}
                      >
                        <Plus /> Add
                      </ActionButton>
                    )}
                  </TableCell>
                  {isOwner && (
                    <TableCell>
                      <ItemControls
                        itemId={item.id}
                        title={item.title}
                        isFirst={i === 0}
                        isLast={i === items.length - 1}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  );
}
