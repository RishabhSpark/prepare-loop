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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
type Column = [header: string, value: (row: Row) => unknown];

const d10 = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : v);
const names = (xs: { name: string }[] | undefined) => (xs ?? []).map((x) => x.name).join(", ");

/** Table views for list operations: which columns, in what order. The id is always last. */
const COLUMNS: Record<string, Column[]> = {
  "feedback.list": [
    ["kind", (r) => r.kind],
    ["title", (r) => r.title],
    ["status", (r) => r.status],
    ["reply", (r) => r.reply || "—"],
  ],
  "problems.list": [
    ["title", (r) => r.title],
    ["difficulty", (r) => r.difficulty],
    ["status", (r) => r.status],
    ["next review", (r) => r.nextReviewDate],
    ["patterns", (r) => names(r.patterns)],
  ],
  "problems.due": [
    ["title", (r) => r.title],
    ["difficulty", (r) => r.difficulty],
    ["last", (r) => r.lastResult],
    ["last attempt", (r) => r.lastAttemptDate],
    ["patterns", (r) => names(r.patterns)],
  ],
  "attempts.list": [
    ["date", (r) => r.date],
    ["result", (r) => r.result],
    ["minutes", (r) => r.minutes],
    ["notes", (r) => r.notes],
  ],
  "patterns.list": [
    ["name", (r) => r.name],
    ["study", (r) => r.studyStatus],
    ["problems", (r) => r.problemCount],
  ],
  "lists.browse": [
    ["title", (r) => r.title],
    ["by", (r) => (r.builtIn ? "built-in" : r.mine ? "you" : (r.ownerName ?? "someone"))],
    ["questions", (r) => r.itemCount],
    ["followers", (r) => r.followerCount],
    ["following", (r) => (r.following ? "yes" : "")],
  ],
  "lists.following": [
    ["title", (r) => r.title],
    ["done", (r) => `${r.progress.completed}/${r.progress.total}`],
    ["mastered", (r) => r.progress.mastered],
  ],
  "concepts.list": [
    ["name", (r) => r.name],
    ["category", (r) => r.category],
    ["confidence", (r) => r.confidence],
    ["last review", (r) => r.lastReviewedDate],
  ],
  "practice.list": [
    ["date", (r) => r.date],
    ["question", (r) => r.problemName],
    ["rating", (r) => r.selfRating],
    ["missed", (r) => r.missed],
  ],
  "questions.list": [
    ["question", (r) => r.name],
    ["category", (r) => r.category],
    ["difficulty", (r) => r.difficulty],
    ["practised", (r) => r.practised],
    ["last", (r) => r.lastPractised],
  ],
  "applications.list": [
    ["company", (r) => r.companyName],
    ["role", (r) => r.role],
    ["stage", (r) => r.stage],
    ["applied", (r) => r.appliedDate],
    ["follow up", (r) => r.nextFollowUpDate],
  ],
  "companies.list": [
    ["name", (r) => r.name],
    ["tier", (r) => r.tier],
    ["applications", (r) => r.applicationCount],
    ["website", (r) => r.website],
  ],
  "contacts.list": [
    ["name", (r) => r.name],
    ["company", (r) => r.companyName],
    ["role", (r) => r.role],
    ["relationship", (r) => r.relationship],
    ["last contacted", (r) => r.lastContactedDate],
  ],
  "interviews.list": [
    ["date", (r) => `${r.scheduledDate}${r.scheduledTime ? ` ${r.scheduledTime}` : ""}`],
    ["company", (r) => r.companyName],
    ["role", (r) => r.role],
    ["round", (r) => r.roundType],
    ["outcome", (r) => r.outcome],
  ],
  "stories.list": [
    ["title", (r) => r.title],
    ["tags", (r) => (r.tags ?? []).join(", ")],
  ],
  "stories.tags": [
    ["tag", (r) => r.name],
    ["stories", (r) => r.count],
  ],
  "mocks.list": [
    ["date", (r) => r.date],
    ["type", (r) => r.type],
    ["rating", (r) => r.rating],
    ["partner", (r) => r.partner],
  ],
  "offers.list": [
    ["company", (r) => r.companyName],
    ["role", (r) => r.role],
    ["currency", (r) => r.currency],
    ["base", (r) => r.base],
    ["annual", (r) => `${r.annual}${r.bestAnnual ? " ★" : ""}`],
    ["first year", (r) => `${r.firstYear}${r.bestFirstYear ? " ★" : ""}`],
  ],
  search: [
    ["type", (r) => r.type],
    ["title", (r) => r.title],
    ["detail", (r) => r.detail],
  ],
};

function columnTable(rows: Row[], columns: Column[], s: Style) {
  return table(
    rows.map((r) => Object.fromEntries([...columns.map(([h, f]) => [h, f(r)]), ["id", r.id]])),
    undefined,
    s,
  );
}

const section = (s: Style, title: string, body: string) => `\n${s.bold(title)}\n${body}`;

const showProblem = (d: Row, s: Style) =>
  [
    `${s.bold(d.problem.title)} ${s.dim(`${d.problem.difficulty} · ${d.problem.status} · ${d.problem.id}`)}`,
    d.problem.url ? d.problem.url : "",
    `Next review ${d.problem.nextReviewDate ?? "—"} · clean streak ${d.problem.consecutiveClean} · patterns ${names(d.problem.patterns) || "—"}`,
    d.problem.keyIdeaNotes ? `Key idea: ${d.problem.keyIdeaNotes}` : "",
    section(
      s,
      `Attempts (${d.attempts.length})`,
      columnTable(d.attempts, COLUMNS["attempts.list"]!, s),
    ),
  ]
    .filter(Boolean)
    .join("\n");

const showApplication = (d: Row, s: Style) =>
  [
    `${s.bold(`${d.application.companyName} — ${d.application.role}`)} ${s.dim(`${d.application.stage} · ${d.application.id}`)}`,
    `Applied ${d.application.appliedDate ?? "—"} · follow up ${d.application.nextFollowUpDate ?? "—"} · source ${d.application.source}`,
    d.application.jobUrl ?? "",
    d.application.notes ? `Notes: ${d.application.notes}` : "",
    section(
      s,
      "Stage history",
      d.history.map((e: Row) => `  ${d10(e.at)} ${e.fromStage ?? "—"} → ${e.toStage}`).join("\n") ||
        "  (none)",
    ),
    section(s, "Interviews", columnTable(d.interviews, COLUMNS["interviews.list"]!, s)),
    d.offer
      ? section(
          s,
          "Offer",
          `  ${d.offer.currency} ${d.offer.base} base · ${d.offer.annual}/yr · ${d.offer.firstYear} first year`,
        )
      : "",
    section(s, "Contacts at the company", columnTable(d.contacts, COLUMNS["contacts.list"]!, s)),
  ]
    .filter(Boolean)
    .join("\n");

const showInterview = (d: Row, s: Style) =>
  [
    `${s.bold(`${d.companyName} — ${d.role}`)} ${s.dim(`${d.roundType} · ${d.id}`)}`,
    `${d.scheduledDate}${d.scheduledTime ? ` ${d.scheduledTime}` : ""}${d.durationMinutes ? ` · ${d.durationMinutes} min` : ""} · ${d.outcome}`,
    d.feedbackNotes ? `Feedback: ${d.feedbackNotes}` : "",
    section(s, "Patterns to revise", `  ${names(d.patterns) || "(none)"}`),
    section(
      s,
      "Checklist",
      d.checklist
        .map((c: Row) => `  ${c.done ? s.green("✓") : "○"} ${c.text} ${s.dim(c.id)}`)
        .join("\n") || "  (empty)",
    ),
    section(
      s,
      "Stories",
      d.stories.map((st: Row) => `  ${st.title} ${s.dim(st.tags.join(", "))}`).join("\n") ||
        "  (none linked)",
    ),
  ]
    .filter(Boolean)
    .join("\n");

const showStory = (d: Row, s: Style) =>
  [
    `${s.bold(d.title)} ${s.dim(`${d.tags.join(", ")} · ${d.id}`)}`,
    ...(["situation", "task", "action", "result"] as const).map(
      (k) => `\n${s.bold(k[0]!.toUpperCase() + k.slice(1))}\n${d[k] || "—"}`,
    ),
    d.interviews.length
      ? section(s, "Linked interviews", columnTable(d.interviews, COLUMNS["interviews.list"]!, s))
      : "",
  ]
    .filter(Boolean)
    .join("\n");

const showList = (d: Row, s: Style) =>
  [
    `${s.bold(d.list.title)} ${s.dim(d.list.id)}`,
    d.list.description,
    `Progress: ${d.progress.completed}/${d.progress.total} solved · ${d.progress.mastered} mastered · ${d.progress.inBank} in your bank`,
    "",
    table(
      d.items.map((i: Row) => ({
        question: i.title,
        difficulty: i.difficulty,
        topic: i.topic,
        yours: i.problem ? i.problem.status : "—",
      })),
      undefined,
      s,
    ),
  ]
    .filter((l) => l !== undefined)
    .join("\n");

const stats = (d: Row, s: Style) =>
  [
    `Streak ${d.streakDays} days · ${d.problems.started} problems started, ${d.problems.mastered} mastered, ${d.problems.backlog} in backlog`,
    `System design: ${d.systemDesign.practices} practices (${d.systemDesign.practicesLast30Days} in 30 days), ${d.systemDesign.conceptReviews} concept reviews`,
    section(
      s,
      "New problems per week (vs goal)",
      d.newProblemsPerWeek.map((w: Row) => `  ${w.weekStart}  ${w.count}/${w.goal}`).join("\n"),
    ),
    section(
      s,
      "Pattern strength (weakest first)",
      d.patternStrength
        .map(
          (p: Row) =>
            `  ${p.name}: ${Math.round(p.cleanRate * 100)}% clean (${p.clean}/${p.attempts})`,
        )
        .join("\n") || "  (no attempts yet)",
    ),
    section(
      s,
      "Application funnel",
      d.applicationFunnel.map((f: Row) => `  ${f.stage}: ${f.count}`).join("\n"),
    ),
  ].join("\n");

const weekly = (d: Row, s: Style) => {
  const w = d.summary;
  return [
    s.bold(`Week ${d.weekStart} – ${d.weekEnd}`),
    `Tasks ${w.tasks.done}/${w.tasks.total} done (${w.tasks.skipped} skipped) · ${w.minutes.actual}/${w.minutes.planned} min`,
    `Problems: ${w.problems.started} new, ${w.problems.attempts} attempts, ${w.problems.clean} clean`,
    `System design: ${w.systemDesign.practices} practices, ${w.systemDesign.conceptReviews} reviews`,
    `Pipeline: ${w.pipeline.added} added, ${w.pipeline.moved} moved, ${w.pipeline.interviews} interviews, ${w.pipeline.offers} offers, ${w.pipeline.rejections} rejections`,
    d.reflection
      ? section(
          s,
          "Reflection",
          `  Went well: ${d.reflection.wentWell}\n  To improve: ${d.reflection.toImprove}\n  Next week: ${d.reflection.nextWeekFocus}`,
        )
      : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const releases = (d: Row[], s: Style) =>
  d
    .map((r) =>
      [
        `${s.bold(`v${r.version}`)} ${s.dim(r.releasedOn)} ${r.title}`,
        r.summary,
        ...(
          [
            ["New", r.new],
            ["Improved", r.improved],
            ["Fixed", r.fixed],
            ["Known issues", r.knownIssues],
          ] as [string, string[]][]
        )
          .filter(([, items]) => items.length > 0)
          .map(([label, items]) => `${s.bold(label)}\n${items.map((t) => `  • ${t}`).join("\n")}`),
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");

export const RENDERERS: Record<string, Renderer> = {
  "releases.list": releases as Renderer,
  today: today as Renderer,
  me: whoami as Renderer,
  "tokens.list": tokens as Renderer,
  "problems.show": showProblem as Renderer,
  "applications.show": showApplication as Renderer,
  "interviews.show": showInterview as Renderer,
  "stories.show": showStory as Renderer,
  "lists.show": showList as Renderer,
  stats: stats as Renderer,
  "backup.export": ((data: unknown) => JSON.stringify(data, null, 2)) as Renderer,
  "weekly.show": weekly as Renderer,
  ...Object.fromEntries(
    Object.entries(COLUMNS).map(([op, cols]) => [
      op,
      ((rows: Row[], s: Style) => columnTable(rows, cols, s)) as Renderer,
    ]),
  ),
};

export function render(operation: string, data: unknown, style: Style): string {
  const renderer = RENDERERS[operation];
  if (renderer) return renderer(data as never, style);
  // Write operations answer with a sentence saying what changed.
  if (
    data &&
    typeof data === "object" &&
    typeof (data as { message?: unknown }).message === "string"
  ) {
    const { message, id } = data as { message: string; id?: string };
    return message + (id ? style.dim(` (${id})`) : "");
  }
  return generic(data, style);
}
