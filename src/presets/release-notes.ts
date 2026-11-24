import type { ReleaseNoteKind } from "@/db/schema/shared";

/**
 * What changed in each version, newest first. This file is the source of truth: the release
 * step (`npm run db:deploy`) copies it into the database, and the Release notes page and
 * `prepareloop releases list` read it from there. Add an entry in the pull request that
 * ships a change worth telling people about; known issues go in the version that has them
 * and are dropped from later entries once fixed.
 */
export type ReleaseNoteEntry = {
  /** Matches the app version in package.json, without a leading "v". */
  version: string;
  /** YYYY-MM-DD */
  releasedOn: string;
  title: string;
  summary?: string;
  items: { kind: ReleaseNoteKind; text: string }[];
};

export const RELEASE_NOTES: ReleaseNoteEntry[] = [
  {
    version: "1.2.0",
    releasedOn: "2026-11-24",
    title: "One look, and your agent too",
    summary:
      "The website now looks like the app, and the CLI works with whichever coding agent you use.",
    items: [
      {
        kind: "improved",
        text: "The home page and sign-in page use the app's own look, with real screenshots of the app in light and dark, and they work properly on phones.",
      },
      {
        kind: "new",
        text: "Install and docs pages for the CLI, with steps for macOS, Windows and Linux.",
      },
      {
        kind: "new",
        text: "The Prepare Loop logo in the sidebar and the browser tab, an icon for your phone's home screen, and a preview card when you share a link.",
      },
      {
        kind: "improved",
        text: "prepareloop login now signs in to Prepare Loop with no setup, and each account is saved under its email.",
      },
      {
        kind: "new",
        text: "prepareloop skill install adds the skill to every coding agent on your computer: Claude Code, Codex, Cursor, Antigravity, Gemini CLI and GitHub Copilot.",
      },
    ],
  },
  {
    version: "1.1.0",
    releasedOn: "2026-11-24",
    title: "A front door",
    summary:
      "Prepare Loop now has a public home page, so you can see what it does before you sign in.",
    items: [
      {
        kind: "new",
        text: "A landing page that shows the app at work: a sample Today plan, your week's hours, the application pipeline, the command palette and the CLI and agent.",
      },
      {
        kind: "improved",
        text: "A redesigned sign-in page. Signed-in visitors go straight to the app, and Today now lives at /today.",
      },
      {
        kind: "fixed",
        text: "The command palette no longer crashes when you open it.",
      },
    ],
  },
  {
    version: "1.0.0",
    releasedOn: "2026-11-05",
    title: "Prepare Loop is public",
    summary:
      "The first public release: your interview prep and job search in one place, now open to everyone with a Google account.",
    items: [
      {
        kind: "new",
        text: "Sign in with Google. Every account is private: you only ever see your own data.",
      },
      {
        kind: "new",
        text: "Delete your account and everything in it from Settings, any time. Export a backup first if you want to keep your data.",
      },
      { kind: "new", text: "A privacy policy and terms of service, linked from the sign-in page." },
      { kind: "new", text: "Release notes: this page, with what's new in every version." },
      {
        kind: "new",
        text: "Report a bug and request a feature from inside the app, and follow their status.",
      },
      {
        kind: "new",
        text: "The prepareloop command line tool and agent skill: ask Claude Code or run commands to see today's plan, log attempts and manage applications.",
      },
      {
        kind: "improved",
        text: "Only the lists you follow feed your daily plan and your pace, so the plan matches what you chose to work on.",
      },
      {
        kind: "improved",
        text: "Signing in always shows the account chooser, and a failed sign-in now says why.",
      },
      {
        kind: "improved",
        text: "Security hardening: an updated web framework, stricter browser security headers, and your sign-in provider's tokens are no longer stored.",
      },
      {
        kind: "fixed",
        text: "Backups exported before the rename to Prepare Loop restore correctly.",
      },
      {
        kind: "known_issue",
        text: "Email sync (reading job emails from Gmail) was removed before launch, so job emails are no longer suggested as pipeline updates.",
      },
      {
        kind: "known_issue",
        text: "GitHub sign-in isn't enabled yet; use Google.",
      },
      {
        kind: "known_issue",
        text: "The app runs on a free tier, so the first page load after a quiet spell can take a few seconds while the database wakes up.",
      },
    ],
  },
];
