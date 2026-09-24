import type { PlanTaskKind } from "@/core/planner";

/** Where to go to actually do a plan task. */
export function taskLink(
  kind: PlanTaskKind,
  refId: string | null,
): { href: string; label: string } {
  switch (kind) {
    case "revision":
    case "new_problem":
      return { href: `/dsa/${refId}`, label: "Log attempt" };
    case "follow_up":
      return { href: `/applications/${refId}`, label: "Open application" };
    case "interview_prep":
      return { href: `/interviews/${refId}`, label: "Prep checklist" };
    case "pattern_study":
      return { href: `/dsa?pattern=${refId}`, label: "Pattern problems" };
    case "sd_practice":
      return { href: "/system-design?tab=practice", label: "Log practice" };
    case "sd_concept_review":
      return { href: "/system-design", label: "Review concept" };
  }
}
