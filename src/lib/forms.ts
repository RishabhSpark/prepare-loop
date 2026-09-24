import type { z } from "zod";

export type ActionState = { ok?: boolean; error?: string; message?: string } | undefined;

/** A short, human-readable message for the first validation problem. */
export function firstIssue(error: z.ZodError, labels: Record<string, string> = {}): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid input";
  const key = issue.path.map(String).join(".");
  const label = labels[key] ?? labels[String(issue.path[0] ?? "")];
  return label ? `${label}: ${issue.message}` : issue.message;
}

export function str(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === "string" ? v.trim() : "";
}

/** Parses a numeric field; blank becomes null, garbage becomes NaN (and fails validation). */
export function num(fd: FormData, name: string): number | null {
  const v = str(fd, name);
  return v === "" ? null : Number(v);
}

/** A textarea's value, untrimmed ("" if missing). */
export function text(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === "string" ? v : "";
}
