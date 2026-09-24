import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { DifficultyBadge, StatusBadge } from "@/components/dsa/badges";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getDb } from "@/db/client";
import { listPatterns } from "@/db/repos/patterns";
import { listProblems } from "@/db/repos/problems";
import { todayFor } from "@/core/dates";
import { problemFiltersFromSearchParams } from "@/lib/problem-form";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { ImportPresets } from "@/components/presets/import-presets";
import { DSA_LISTS } from "@/presets/dsa";
import { ProblemFilters } from "./filters";
import { importDsaListAction } from "./preset-actions";
import { QuickAdd } from "./quick-add";

export const metadata = { title: "DSA" };

export default async function DsaPage(props: PageProps<"/dsa">) {
  const userId = await requireUserId();
  const params = await props.searchParams;
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);
  const timeZone = settings.timeZone;
  const patterns = (await listPatterns(db, userId)).map(({ id, name }) => ({ id, name }));
  const filters = problemFiltersFromSearchParams(params, today);
  const problems = await listProblems(db, userId, filters);
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader title="DSA" description="Your problems, from backlog to mastered." />
      <div className="flex flex-col gap-4">
        <QuickAdd
          patterns={patterns}
          autoFocus={params.add === "1"}
          activePatternId={filters.patternId}
        />
        <ImportPresets
          title="Import a proven list"
          items={DSA_LISTS.map(({ id, label, description }) => ({
            id,
            label,
            description,
            href: `/dsa?list=${id}`,
          }))}
          action={importDsaListAction}
        />
        <Suspense>
          <ProblemFilters patterns={patterns} />
        </Suspense>
        {problems.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">
            {filtered
              ? "No problems match these filters."
              : "No problems yet. Add the first one to your backlog above."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Difficulty</TableHead>
                <TableHead>Patterns</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Next review</TableHead>
                <TableHead>Added</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {problems.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="max-w-80 font-medium">
                    <div className="flex items-center gap-1.5">
                      <Link href={`/dsa/${p.id}`} className="truncate hover:underline">
                        {p.title}
                      </Link>
                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          aria-label={`Open ${p.title} in a new tab`}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ExternalLink className="size-3.5" />
                        </a>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <DifficultyBadge difficulty={p.difficulty} />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {p.patterns.map((pt) => (
                        <Badge key={pt.id} variant="outline" className="font-normal">
                          {pt.name}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.nextReviewDate ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {todayFor(timeZone, p.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <p className="text-muted-foreground text-xs">
          {problems.length} problem{problems.length === 1 ? "" : "s"}
          {filtered ? " match" : ""}
        </p>
      </div>
    </>
  );
}
