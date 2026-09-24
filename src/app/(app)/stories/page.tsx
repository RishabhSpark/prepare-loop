import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { UrlSearch } from "@/components/url-search";
import { getDb } from "@/db/client";
import { listStories, listTags } from "@/db/repos/stories";
import { requireUserId } from "@/lib/session";
import { cn } from "@/lib/utils";
import { Stories } from "./stories";

export const metadata = { title: "Stories" };

export default async function StoriesPage(props: PageProps<"/stories">) {
  const userId = await requireUserId();
  const params = await props.searchParams;
  const db = await getDb();
  const tag = typeof params.tag === "string" ? params.tag : undefined;
  const q = typeof params.q === "string" ? params.q : undefined;
  const tags = await listTags(db, userId);
  const stories = await listStories(db, userId, { tag, search: q });
  const href = (t?: string) => {
    const p = new URLSearchParams();
    if (t) p.set("tag", t);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/stories?${s}` : "/stories";
  };

  return (
    <>
      <PageHeader title="Stories" description="Your STAR story bank for behavioral rounds." />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Suspense>
          <UrlSearch placeholder="Search stories" />
        </Suspense>
        {tags.length > 0 && (
          <nav className="flex flex-wrap gap-1.5" aria-label="Filter by tag">
            <Link
              href={href()}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs",
                !tag && "bg-primary text-primary-foreground",
              )}
            >
              All
            </Link>
            {tags.map((t) => (
              <Link
                key={t.name}
                href={href(t.name)}
                aria-current={tag === t.name ? "page" : undefined}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs",
                  tag === t.name ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                )}
              >
                {t.name} <span className="opacity-60">{t.count}</span>
              </Link>
            ))}
          </nav>
        )}
      </div>
      <Stories
        stories={stories.map((s) => ({
          id: s.id,
          title: s.title,
          situation: s.situation,
          task: s.task,
          action: s.action,
          result: s.result,
          tags: s.tags,
        }))}
      />
    </>
  );
}
