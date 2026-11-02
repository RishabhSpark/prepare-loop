import { z } from "zod";
import type { ReleaseNote } from "@/db/repos/release-notes";
import { defineOperation } from "./define";

export const listReleases = defineOperation<ReleaseNote[]>()({
  name: "releases.list",
  summary: "What changed in each version: new, improved, fixed and known issues",
  access: "read",
  input: z.strictObject({}),
  cli: {
    command: ["releases", "list"],
    examples: ["prepareloop releases list", "prepareloop releases list --json"],
  },
});
