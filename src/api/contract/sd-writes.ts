import { z } from "zod";
import { DIFFICULTIES } from "@/core/domain";
import { dateInput, defineOperation, longText } from "./define";
import type { Written } from "./dsa-writes";

const conceptRef = z.string().min(1).describe("Concept id or name");
const confidence = z.number().int().min(1).max(5).describe("1 (shaky) to 5 (solid)");
const rating = z
  .number()
  .int()
  .min(1)
  .max(5)
  .describe("How it went, 1 (struggled) to 5 (nailed it)");
const questionRef = z.string().min(1).describe("Id or name of one of your own questions");

export const addConcept = defineOperation<Written & { id: string }>()({
  name: "concepts.add",
  summary: "Add a system design concept to track",
  access: "write",
  input: z.strictObject({
    name: z.string().min(1),
    confidence,
    category: z.string().optional(),
    notes: longText(z.string()).optional(),
    links: z.array(z.string()).optional().describe("Resource links"),
  }),
  cli: {
    command: ["concepts", "add"],
    positional: ["name"],
    examples: ['prepareloop concepts add "Consistent hashing" --confidence 2 --category Storage'],
  },
});

export const updateConcept = defineOperation<Written>()({
  name: "concepts.update",
  summary: "Change a concept's name, category, confidence, notes or links",
  access: "write",
  input: z.strictObject({
    concept: conceptRef,
    name: z.string().min(1).optional(),
    confidence: confidence.optional(),
    category: z.string().optional(),
    notes: longText(z.string()).optional(),
    links: z.array(z.string()).optional().describe("Replaces the resource links"),
  }),
  cli: { command: ["concepts", "update"], positional: ["concept"] },
});

export const deleteConcept = defineOperation<Written>()({
  name: "concepts.delete",
  summary: "Delete a concept and its review history",
  access: "destructive",
  input: z.strictObject({ concept: conceptRef }),
  cli: { command: ["concepts", "delete"], positional: ["concept"] },
});

export const reviewConcept = defineOperation<Written>()({
  name: "concepts.review",
  summary: "Record that you reviewed a concept (optionally with a new confidence)",
  access: "write",
  input: z.strictObject({
    concept: conceptRef,
    confidence: confidence.optional(),
    date: dateInput().optional(),
  }),
  cli: {
    command: ["concepts", "review"],
    positional: ["concept"],
    examples: ['prepareloop concepts review "caching" --confidence 4'],
  },
});

export const importConcepts = defineOperation<Written & { added: number; skipped: number }>()({
  name: "concepts.import-presets",
  summary: "Add the built-in starter concepts you don't have yet",
  access: "write",
  input: z.strictObject({}),
  cli: { command: ["concepts", "import-presets"] },
});

export const logPractice = defineOperation<Written & { id: string }>()({
  name: "practice.log",
  summary: "Log a system design practice session (ticks off the plan task if it's today)",
  access: "write",
  input: z.strictObject({
    question: z.string().min(1).describe("What you designed"),
    rating,
    date: dateInput().optional().describe("When (default: today)"),
    missed: longText(z.string()).optional().describe("What you missed"),
    notes: longText(z.string()).optional(),
  }),
  cli: {
    command: ["practice", "log"],
    positional: ["question"],
    examples: ['prepareloop practice log "Design a URL shortener" --rating 3 --missed "analytics"'],
  },
});

export const updatePractice = defineOperation<Written>()({
  name: "practice.update",
  summary: "Correct a practice entry",
  access: "write",
  input: z.strictObject({
    entry: z.string().min(1).describe("Practice entry id (see practice list)"),
    question: z.string().min(1).optional(),
    rating: rating.optional(),
    date: dateInput().optional(),
    missed: longText(z.string()).optional(),
    notes: longText(z.string()).optional(),
  }),
  cli: { command: ["practice", "update"], positional: ["entry"] },
});

export const deletePractice = defineOperation<Written>()({
  name: "practice.delete",
  summary: "Delete a practice entry",
  access: "destructive",
  input: z.strictObject({ entry: z.string().min(1).describe("Practice entry id") }),
  cli: { command: ["practice", "delete"], positional: ["entry"] },
});

export const addQuestion = defineOperation<Written & { id: string }>()({
  name: "questions.add",
  summary: "Add your own question to the system design question bank",
  access: "write",
  input: z.strictObject({
    name: z.string().min(1),
    difficulty: z.enum(DIFFICULTIES),
    category: z.string().optional(),
    notes: longText(z.string()).optional(),
  }),
  cli: {
    command: ["questions", "add"],
    positional: ["name"],
    examples: [
      'prepareloop questions add "Design a coupon system" --difficulty medium --category Commerce',
    ],
  },
});

export const updateQuestion = defineOperation<Written>()({
  name: "questions.update",
  summary: "Change one of your own questions",
  access: "write",
  input: z.strictObject({
    question: questionRef,
    name: z.string().min(1).optional(),
    difficulty: z.enum(DIFFICULTIES).optional(),
    category: z.string().optional(),
    notes: longText(z.string()).optional(),
  }),
  cli: { command: ["questions", "update"], positional: ["question"] },
});

export const deleteQuestion = defineOperation<Written>()({
  name: "questions.delete",
  summary: "Delete one of your own questions (practice already logged stays)",
  access: "destructive",
  input: z.strictObject({ question: questionRef }),
  cli: { command: ["questions", "delete"], positional: ["question"] },
});
