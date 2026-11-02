import { describe, expect, it } from "vitest";
import { RELEASE_NOTE_KINDS } from "@/db/schema/shared";
import { RELEASE_NOTES, type ReleaseNoteEntry } from "@/presets/release-notes";
import { openTestDb } from "../client";
import { compareVersions, ensureReleaseNotes, listReleaseNotes } from "./release-notes";

const entry = (version: string, items: ReleaseNoteEntry["items"] = []): ReleaseNoteEntry => ({
  version,
  releasedOn: "2026-11-01",
  title: `Release ${version}`,
  items,
});

describe("compareVersions", () => {
  it("compares numerically, not as text", () => {
    expect(compareVersions("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("0.9.9", "1.0.0")).toBeLessThan(0);
    expect(compareVersions("1.0", "1.0.0")).toBe(0);
  });
});

describe("release notes in the database", () => {
  it("groups a release's lines by kind, in the order written", async () => {
    const db = await openTestDb();
    await ensureReleaseNotes(db, [
      {
        ...entry("1.0.0", [
          { kind: "new", text: "A" },
          { kind: "fixed", text: "B" },
          { kind: "new", text: "C" },
          { kind: "known_issue", text: "D" },
          { kind: "improved", text: "E" },
        ]),
        summary: "Hello",
      },
    ]);
    const [release] = await listReleaseNotes(db);
    expect(release).toEqual({
      version: "1.0.0",
      releasedOn: "2026-11-01",
      title: "Release 1.0.0",
      summary: "Hello",
      new: ["A", "C"],
      improved: ["E"],
      fixed: ["B"],
      knownIssues: ["D"],
    });
  });

  it("lists the newest version first", async () => {
    const db = await openTestDb();
    await ensureReleaseNotes(db, [entry("1.9.0"), entry("1.10.0"), entry("1.2.0")]);
    expect((await listReleaseNotes(db)).map((r) => r.version)).toEqual([
      "1.10.0",
      "1.9.0",
      "1.2.0",
    ]);
  });

  it("can be run again without duplicating anything", async () => {
    const db = await openTestDb();
    const entries = [entry("1.0.0", [{ kind: "new", text: "A" }])];
    await ensureReleaseNotes(db, entries);
    await ensureReleaseNotes(db, entries);
    const releases = await listReleaseNotes(db);
    expect(releases).toHaveLength(1);
    expect(releases[0].new).toEqual(["A"]);
  });

  it("follows edits to the file: changed text, dropped lines, removed versions", async () => {
    const db = await openTestDb();
    await ensureReleaseNotes(db, [
      entry("1.0.0", [
        { kind: "known_issue", text: "Slow" },
        { kind: "new", text: "A" },
      ]),
      entry("0.9.0"),
    ]);
    await ensureReleaseNotes(db, [
      { ...entry("1.0.0", [{ kind: "new", text: "A, reworded" }]), title: "Renamed" },
    ]);
    const releases = await listReleaseNotes(db);
    expect(releases.map((r) => r.version)).toEqual(["1.0.0"]);
    expect(releases[0]).toMatchObject({ title: "Renamed", new: ["A, reworded"], knownIssues: [] });
  });

  it("empties the table when no versions are listed", async () => {
    const db = await openTestDb();
    await ensureReleaseNotes(db, [entry("1.0.0")]);
    await ensureReleaseNotes(db, []);
    expect(await listReleaseNotes(db)).toEqual([]);
  });
});

describe("the release notes in code", () => {
  it("are well formed: unique, valid, newest first, with text", () => {
    const versions = RELEASE_NOTES.map((r) => r.version);
    expect(new Set(versions).size).toBe(versions.length);
    for (const r of RELEASE_NOTES) {
      expect(r.version, "no leading v").toMatch(/^\d+\.\d+\.\d+$/);
      expect(r.releasedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.title.trim()).not.toBe("");
      expect(r.items.length, `${r.version} has no lines`).toBeGreaterThan(0);
      for (const item of r.items) {
        expect(RELEASE_NOTE_KINDS).toContain(item.kind);
        expect(item.text.trim()).not.toBe("");
      }
    }
    const sorted = [...versions].sort((a, b) => compareVersions(b, a));
    expect(versions, "list the newest version first").toEqual(sorted);
  });
});
