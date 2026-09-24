import { addDays, diffDays, type ISODate } from "./dates";
import { CLOSED_STAGES, type ApplicationStage } from "./domain";

export const STAGE_LABELS: Record<ApplicationStage, string> = {
  wishlist: "Wishlist",
  applied: "Applied",
  recruiter_screen: "Recruiter screen",
  technical_screen: "Technical screen",
  onsite: "Onsite / final",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export type StageMove = {
  /** Null when the stage didn't change (a reorder within the column). */
  event: { fromStage: ApplicationStage; toStage: ApplicationStage } | null;
  /** The applied date after the move. */
  appliedDate: ISODate | null;
};

/**
 * Effects of moving an application to `toStage` on `today`: a history event if the stage
 * changed, and an applied date filled in when it first leaves the wishlist (unless one
 * was already recorded or it went straight to rejected/withdrawn).
 */
export function stageMove(
  app: { stage: ApplicationStage; appliedDate: ISODate | null },
  toStage: ApplicationStage,
  today: ISODate,
): StageMove {
  if (app.stage === toStage) return { event: null, appliedDate: app.appliedDate };
  const leavesWishlist =
    app.stage === "wishlist" && toStage !== "wishlist" && !CLOSED_STAGES.includes(toStage);
  return {
    event: { fromStage: app.stage, toStage },
    appliedDate: app.appliedDate ?? (leavesWishlist ? today : null),
  };
}

export function isClosed(stage: ApplicationStage) {
  return CLOSED_STAGES.includes(stage);
}

export type FollowUpCandidate = {
  stage: ApplicationStage;
  nextFollowUpDate: ISODate | null;
  companyName: string;
};

/** Applications whose follow-up date is today or earlier (open ones only), oldest first. */
export function dueFollowUps<T extends FollowUpCandidate>(apps: T[], today: ISODate): T[] {
  return apps
    .filter((a) => a.nextFollowUpDate !== null && a.nextFollowUpDate <= today && !isClosed(a.stage))
    .sort((a, b) =>
      a.nextFollowUpDate === b.nextFollowUpDate
        ? a.companyName.localeCompare(b.companyName)
        : a.nextFollowUpDate! < b.nextFollowUpDate!
          ? -1
          : 1,
    );
}

/** A follow-up date `days` after `today` — used by "done, follow up again in N days". */
export function nextFollowUp(today: ISODate, days: number | null): ISODate | null {
  return days === null ? null : addDays(today, days);
}

/**
 * New board order for a column after moving `id` to `index` (other cards keep their
 * relative order). Returns the ids in their new order.
 */
export function reorderColumn(columnIds: string[], id: string, index: number): string[] {
  const rest = columnIds.filter((x) => x !== id);
  const at = Math.max(0, Math.min(rest.length, index));
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

export type ScheduledInterview = { scheduledDate: ISODate; scheduledTime: string | null };

/** Interviews on or after `today`, soonest first. */
export function upcomingInterviews<T extends ScheduledInterview>(items: T[], today: ISODate): T[] {
  return items
    .filter((i) => i.scheduledDate >= today)
    .sort((a, b) =>
      a.scheduledDate === b.scheduledDate
        ? (a.scheduledTime ?? "99:99").localeCompare(b.scheduledTime ?? "99:99")
        : a.scheduledDate < b.scheduledDate
          ? -1
          : 1,
    );
}

/** Interviews within the next `windowDays` days (today included). */
export function interviewsInPrepWindow<T extends ScheduledInterview>(
  items: T[],
  today: ISODate,
  windowDays: number,
): T[] {
  return upcomingInterviews(items, today).filter(
    (i) => diffDays(today, i.scheduledDate) < windowDays,
  );
}
