import { DIFFICULTIES, PROBLEM_STATUSES, type Difficulty, type ProblemStatus } from "@/db/schema";
import type { ProblemFilters, ProblemInput } from "@/db/repos/problems";
import { DSA_LISTS } from "@/presets/dsa";
import { str } from "./forms";

export function problemFromForm(fd: FormData): ProblemInput {
  return {
    title: str(fd, "title"),
    url: str(fd, "url"),
    difficulty: str(fd, "difficulty") as Difficulty,
    patternIds: fd.getAll("patternIds").filter((v): v is string => typeof v === "string"),
    keyIdeaNotes: typeof fd.get("keyIdeaNotes") === "string" ? String(fd.get("keyIdeaNotes")) : "",
  };
}

type SearchParams = Record<string, string | string[] | undefined>;

function one(params: SearchParams, key: string): string | undefined {
  const v = params[key];
  return typeof v === "string" && v !== "" ? v : undefined;
}

/** Reads problem-table filters from the URL, ignoring anything invalid. */
export function problemFiltersFromSearchParams(
  params: SearchParams,
  today: string,
): ProblemFilters {
  const difficulty = one(params, "difficulty");
  const status = one(params, "status");
  const list = one(params, "list");
  return {
    patternId: one(params, "pattern"),
    difficulty: (DIFFICULTIES as readonly string[]).includes(difficulty ?? "")
      ? (difficulty as Difficulty)
      : undefined,
    status: (PROBLEM_STATUSES as readonly string[]).includes(status ?? "")
      ? (status as ProblemStatus)
      : undefined,
    search: one(params, "q"),
    dueOn: one(params, "review") === "due" ? today : undefined,
    listId: DSA_LISTS.find((l) => l.id === list)?.id,
  };
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export const STATUS_LABELS: Record<ProblemStatus, string> = {
  backlog: "Backlog",
  in_progress: "In progress",
  revising: "Revising",
  mastered: "Mastered",
};
