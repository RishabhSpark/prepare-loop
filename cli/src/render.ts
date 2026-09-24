import type { OutputOf } from "../../src/api/contract";
import type * as core from "../../src/api/contract/core";
import { generic, table, type Style } from "./format";

/**
 * Human-readable output for operations that deserve more than the generic view. Keyed
 * by operation name; anything missing falls back to `generic`. `--json` never uses these.
 */
type Renderer = (data: never, style: Style) => string;

const today = (d: OutputOf<typeof core.today>, s: Style) => {
  const lines: string[] = [];
  lines.push(s.bold(`Today — ${d.date}`) + s.dim(` (${d.timeZone})`));
  const target =
    d.target.daysLeft === null ? "no target date" : `${d.target.daysLeft} days to ${d.target.date}`;
  lines.push(`Streak ${d.streakDays} day${d.streakDays === 1 ? "" : "s"} · ${target}`);
  if (d.pace && d.pace.status === "behind") {
    lines.push(
      s.yellow(
        `Behind pace: ${d.pace.backlog} in backlog needs ${d.pace.requiredPerDay.toFixed(1)}/day, goal is ${d.pace.goalPerDay}/day.`,
      ),
    );
  }
  lines.push("", s.bold(`Plan (${d.plan.plannedMinutes}/${d.plan.budgetMinutes} min)`));
  if (d.plan.items.length === 0) lines.push("  Nothing planned.");
  for (const item of d.plan.items) {
    const mark =
      item.status === "done" ? s.green("✓") : item.status === "skipped" ? s.dim("–") : "○";
    const extra = [item.carriedOver ? "carried over" : "", item.isOverflow ? "overflow" : ""]
      .filter(Boolean)
      .join(", ");
    lines.push(
      `  ${mark} ${item.title} ${s.dim(`${item.estMinutes}m · ${item.kind}${extra ? ` · ${extra}` : ""} · ${item.id}`)}`,
    );
  }
  lines.push("", s.bold(`Due revisions (${d.dueRevisions.count})`));
  for (const p of d.dueRevisions.problems.slice(0, 10)) {
    lines.push(
      `  ${p.title} ${s.dim(`${p.difficulty}${p.lastResult ? ` · last ${p.lastResult}` : ""}`)}`,
    );
  }
  if (d.dueRevisions.count > 10) lines.push(s.dim(`  …and ${d.dueRevisions.count - 10} more`));
  if (d.followUpsDue.length > 0) {
    lines.push("", s.bold("Follow-ups due"));
    for (const f of d.followUpsDue)
      lines.push(`  ${f.company} — ${f.role} ${s.dim(`due ${f.due}`)}`);
  }
  if (d.upcomingInterviews.length > 0) {
    lines.push("", s.bold("Upcoming interviews"));
    for (const i of d.upcomingInterviews) {
      lines.push(
        `  ${i.date}${i.time ? ` ${i.time}` : ""} ${i.company} — ${i.role} ${s.dim(i.round)}`,
      );
    }
  }
  if (d.pendingEmailSuggestions > 0) {
    lines.push(
      "",
      `${d.pendingEmailSuggestions} email suggestion(s) waiting: \`offerloop inbox list\``,
    );
  }
  return lines.join("\n");
};

const whoami = (d: OutputOf<typeof core.me>, s: Style) =>
  [
    `${s.bold(d.user.email ?? d.user.name ?? d.user.id)}${d.onboarded ? "" : s.yellow(" (onboarding not finished)")}`,
    d.timeZone ? `Time zone ${d.timeZone}, today is ${d.today}` : "",
    `Token access: ${d.token.access === "write" ? "read + write" : "read only"}`,
  ]
    .filter(Boolean)
    .join("\n");

const tokens = (d: OutputOf<typeof core.listTokens>, s: Style) =>
  table(
    d.map((t) => ({
      id: t.id,
      name: t.name,
      access: t.access,
      lastUsed: t.lastUsedAt?.slice(0, 10) ?? "never",
      expires: t.expiresAt.slice(0, 10),
    })),
    undefined,
    s,
  );

export const RENDERERS: Record<string, Renderer> = {
  today: today as Renderer,
  me: whoami as Renderer,
  "tokens.list": tokens as Renderer,
};

export function render(operation: string, data: unknown, style: Style): string {
  const renderer = RENDERERS[operation];
  return renderer ? renderer(data as never, style) : generic(data, style);
}
