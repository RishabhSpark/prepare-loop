import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DifficultyBadge, StatusBadge } from "@/components/dsa/badges";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { listPatterns } from "@/db/repos/patterns";
import { getProblem } from "@/db/repos/problems";
import { requireUserId } from "@/lib/session";
import { ProblemForm } from "./problem-form";

export default async function ProblemPage(props: PageProps<"/dsa/[id]">) {
  const userId = await requireUserId();
  const { id } = await props.params;
  const db = getDb();
  const problem = getProblem(db, userId, id);
  if (!problem) notFound();
  const patterns = listPatterns(db, userId).map(({ id, name }) => ({ id, name }));

  return (
    <>
      <Link
        href="/dsa"
        className="text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" /> All problems
      </Link>
      <PageHeader
        title={problem.title}
        actions={
          <>
            <DifficultyBadge difficulty={problem.difficulty} />
            <StatusBadge status={problem.status} />
            {problem.url && (
              <a
                href={problem.url}
                target="_blank"
                rel="noreferrer noopener"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
              >
                Open <ExternalLink className="size-3.5" />
              </a>
            )}
          </>
        }
      />
      <Card>
        <CardContent>
          <ProblemForm
            problem={{
              id: problem.id,
              title: problem.title,
              url: problem.url,
              difficulty: problem.difficulty,
              keyIdeaNotes: problem.keyIdeaNotes,
              patternIds: problem.patterns.map((p) => p.id),
            }}
            patterns={patterns}
          />
        </CardContent>
      </Card>
      <p className="text-muted-foreground mt-6 text-sm">
        Attempt history and the attempt timer arrive in Phase 2.
      </p>
    </>
  );
}
