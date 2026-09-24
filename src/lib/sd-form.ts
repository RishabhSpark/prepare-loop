import type { ConceptInput } from "@/db/repos/sd-concepts";
import type { PracticeInput } from "@/db/repos/sd-practices";
import { num, str } from "./forms";

export function conceptFromForm(fd: FormData): ConceptInput {
  return {
    name: str(fd, "name"),
    category: str(fd, "category"),
    confidence: num(fd, "confidence") ?? Number.NaN,
    notes: typeof fd.get("notes") === "string" ? String(fd.get("notes")) : "",
    resourceLinks: str(fd, "resourceLinks").split(/\r?\n/),
  };
}

export const CONCEPT_SORTS = ["confidence", "reviewed", "name"] as const;
export type ConceptSort = (typeof CONCEPT_SORTS)[number];

export function practiceFromForm(fd: FormData): PracticeInput {
  return {
    problemName: str(fd, "problemName"),
    date: str(fd, "date"),
    selfRating: num(fd, "selfRating") ?? Number.NaN,
    missed: typeof fd.get("missed") === "string" ? String(fd.get("missed")) : "",
    notes: typeof fd.get("notes") === "string" ? String(fd.get("notes")) : "",
  };
}

export const SELF_RATING_LABELS: Record<number, string> = {
  1: "Struggled",
  2: "Rough",
  3: "Decent",
  4: "Strong",
  5: "Nailed it",
};
