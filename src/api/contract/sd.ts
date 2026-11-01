import { z } from "zod";
import type { Concept, ConceptReview } from "@/db/repos/sd-concepts";
import type { Practice } from "@/db/repos/sd-practices";
import { defineOperation } from "./define";

export type QuestionBankEntry = {
  name: string;
  category: string;
  difficulty: string;
  /** How many times you've logged practice on it. */
  practised: number;
  lastPractised: string | null;
  /** True for questions you added yourself (false for the built-in bank). */
  custom: boolean;
  id: string | null;
};

export const listConcepts = defineOperation<Concept[]>()({
  name: "concepts.list",
  summary: "System design concepts with your confidence",
  access: "read",
  input: z.strictObject({
    category: z.string().optional().describe("Only this category"),
    needsReview: z
      .boolean()
      .optional()
      .describe("Order by what most needs review (weakest, stalest first)"),
  }),
  cli: { command: ["concepts", "list"], examples: ["prepareloop concepts list --needs-review"] },
});

export const showConcept = defineOperation<{ concept: Concept; reviews: ConceptReview[] }>()({
  name: "concepts.show",
  summary: "A concept with its review history",
  access: "read",
  input: z.strictObject({ concept: z.string().min(1).describe("Concept id or name") }),
  cli: { command: ["concepts", "show"], positional: ["concept"] },
});

export const listPractice = defineOperation<Practice[]>()({
  name: "practice.list",
  summary: "Your system design practice log, newest first",
  access: "read",
  input: z.strictObject({
    question: z.string().optional().describe("Only practice on this question"),
  }),
  cli: { command: ["practice", "list"] },
});

export const listQuestions = defineOperation<QuestionBankEntry[]>()({
  name: "questions.list",
  summary: "The system design question bank with how often you've practised each",
  access: "read",
  input: z.strictObject({
    category: z.string().optional().describe("Only this category"),
    unpractised: z.boolean().optional().describe("Only questions you haven't practised yet"),
  }),
  cli: { command: ["questions", "list"], examples: ["prepareloop questions list --unpractised"] },
});
