import { z } from "zod";

// The logic check (engine/logic, docs/LOGIC.md): facts pulled from one passage, and the saved check file per finding.

export const FACT_SLOTS = ["consequence", "force", "reason", "condition", "grades"] as const;
export type FactSlot = (typeof FACT_SLOTS)[number];

/** One fact: a slot, a value from the fixed vocabulary, and the exact words of the passage it rests on. */
export const FactSchema = z.object({
  slot: z.enum(FACT_SLOTS),
  value: z.string().min(1),
  words: z.string(),
}).strict();

/** One handbook rule inside a passage (a passage may hold up to three). A slot with no fact = "not stated". */
export const HandbookRuleFactsSchema = z.object({ facts: z.array(FactSchema).max(24) }).strict();

/** What the fact reader returns for one passage. It never says "conflict". */
export const FactsSchema = z.object({ rules: z.array(HandbookRuleFactsSchema).max(3) }).strict();

export type Fact = z.infer<typeof FactSchema>;
export type HandbookRuleFacts = z.infer<typeof HandbookRuleFactsSchema>;
export type Facts = z.infer<typeof FactsSchema>;

const hex = z.string().regex(/^[0-9a-f]{12,64}$/);
const verdict = z.enum(["clear", "possible", "none"]);

const KeptFactSchema = FactSchema.extend({ page: z.number().int().nonnegative(), from: z.enum(["reader", "defender"]), rule: z.number().int().nonnegative() }).strict();
const RejectedFactSchema = FactSchema.extend({ why: z.string().min(1), from: z.enum(["reader", "defender"]) }).strict();

export const TestCaseSchema = z.object({
  grade: z.string().min(1),
  whatHappened: z.string().min(1),
  handbookSays: z.string().min(1),
  handbookWords: z.string(),
  lawSays: z.string().min(1),
  lawWords: z.array(z.string().min(1)).min(1),
  assumptions: z.array(z.string()),
}).strict();

export const DefenderRecordSchema = z.object({
  asked: z.boolean(),
  searchedPages: z.array(z.number().int().nonnegative()),
  passages: z.array(z.object({ page: z.number().int().nonnegative(), start: z.number().int().nonnegative(), end: z.number().int().nonnegative(), why: z.string() }).strict()),
  returned: z.array(FactSchema.extend({ page: z.number().int().nonnegative() }).strict()),
  verdictBefore: verdict,
  verdictAfter: verdict,
  costUsd: z.number().nonnegative(),
  note: z.string(),
}).strict();

/** public-data/live/logic/<finding id>.json — one per finding the logic check looked at. */
export const CheckSchema = z.object({
  schemaVersion: z.literal(1),
  /** One check file per handbook page and rule; every published finding id (one per school) it covers. */
  findingId: z.string().min(1),
  findingIds: z.array(z.string().min(1)).min(1),
  ruleId: z.string().min(1),
  cardId: z.string().min(1),
  lawFile: z.string().min(1),
  lawHash: hex,
  doc: z.object({ id: z.string().min(1), title: z.string(), url: z.string(), fileHash: hex, schoolYear: z.string().nullable(), textFile: z.string().min(1) }).strict(),
  page: z.number().int().nonnegative(),
  // start/end: where the passage sits in the page text, or -1 when the passage is the shortlist's cleaned-up text
  // (verify then rebuilds it with the same plain-code shortlist and matches the hash).
  passage: z.object({ start: z.number().int().min(-1), end: z.number().int().min(-1), hash: hex }).strict(),
  facts: z.array(KeptFactSchema),
  rejected: z.array(RejectedFactSchema),
  notStated: z.array(z.object({ rule: z.number().int().nonnegative(), slots: z.array(z.enum(FACT_SLOTS)) }).strict()),
  verdict,
  decidingFacts: z.array(z.object({ id: z.string(), question: z.string() }).strict()),
  testCase: TestCaseSchema.nullable(),
  todaysDecision: z.enum(["clear", "possible", "none"]),
  defender: DefenderRecordSchema,
  solverAgrees: z.boolean(),
  /** The checker's exact input and output, each with a sha256, so `scripts/logic.ts verify` can replay it with no AI. */
  checkerInput: z.object({ rules: z.array(z.unknown()), context: z.object({ schoolYear: z.number().int().nullable(), schoolGrades: z.tuple([z.number().int(), z.number().int()]).nullable() }).strict() }).strict(),
  checkerInputHash: hex,
  checkerOutput: z.object({ verdict, decidingSet: z.array(z.string()), cases: z.number().int().nonnegative(), conflictCases: z.number().int().nonnegative() }).strict(),
  checkerOutputHash: hex,
  model: z.string().min(1),
  factPromptHash: hex,
  defenderPromptHash: hex,
  checkedAt: z.string().min(1),
}).strict();

export type Check = z.infer<typeof CheckSchema>;
export type TestCase = z.infer<typeof TestCaseSchema>;
export type DefenderRecord = z.infer<typeof DefenderRecordSchema>;
